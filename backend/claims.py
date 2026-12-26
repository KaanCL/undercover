"""Reading claims and the rules for changing them."""

import json
import sqlite3
from datetime import UTC, datetime
from typing import Any

from fastapi import HTTPException

from backend.models import (
    AgentDecision,
    Claim,
    ClaimSummary,
    NewDecision,
    NewStep,
    Step,
)
from backend.seed import load

AGENT = "UnderCover Agent"


def now() -> str:
    """Return the current time in UTC."""
    return datetime.now(UTC).isoformat(timespec="seconds")


def find(db: sqlite3.Connection, claim_id: str) -> sqlite3.Row:
    """Return a claim's row, or a 404."""
    row = db.execute("SELECT * FROM claims WHERE claim_id = ?", [claim_id]).fetchone()
    if row is None:
        raise HTTPException(404, f"There is no claim {claim_id}.")
    return row


def decisions(db: sqlite3.Connection, claim_id: str) -> list[dict[str, Any]]:
    """Return a claim's decisions, oldest first. The last one stands."""
    rows = db.execute(
        "SELECT * FROM decisions WHERE claim_id = ? ORDER BY id", [claim_id]
    )
    return [dict(row) for row in rows]


def details(db: sqlite3.Connection, row: sqlite3.Row) -> dict[str, Any]:
    """Join a claim's row to its policy, plan, customer and decisions."""
    record = json.loads(row["record"])
    policy = json.loads(
        db.execute(
            "SELECT record FROM policies WHERE policy_id = ?", [record["policy_id"]]
        ).fetchone()["record"]
    )
    plan = json.loads(
        db.execute(
            "SELECT record FROM plans WHERE plan = ?", [policy["plan"]]
        ).fetchone()["record"]
    )
    customer = json.loads(
        db.execute(
            "SELECT record FROM customers WHERE customer_id = ?",
            [record["customer_id"]],
        ).fetchone()["record"]
    )
    made = decisions(db, row["claim_id"])
    return {
        **record,
        **dict(row),
        "policy": policy,
        "plan_terms": plan,
        "customer": customer,
        "customer_name": customer["name"],
        "decisions": made,
        "decision": made[-1] if made else None,
    }


def get(db: sqlite3.Connection, claim_id: str) -> Claim:
    """Return one claim in full."""
    return Claim.model_validate(details(db, find(db, claim_id)))


def queue(db: sqlite3.Connection) -> list[ClaimSummary]:
    """Return every claim in queue order."""
    rows = db.execute("SELECT * FROM claims ORDER BY claim_id").fetchall()
    return [ClaimSummary.model_validate(details(db, row)) for row in rows]


def move(db: sqlite3.Connection, claim_id: str, old: str, new: str) -> None:
    """Move a claim from one state to another, or a 409 if it isn't in the first."""
    row = find(db, claim_id)
    moved = db.execute(
        "UPDATE claims SET state = ? WHERE claim_id = ? AND state = ?",
        [new, claim_id, old],
    )
    if moved.rowcount == 0:
        state = row["state"].replace("_", " ")
        raise HTTPException(409, f"{claim_id} is {state}, not {old.replace('_', ' ')}.")


def handler_name(db: sqlite3.Connection, handler_id: str) -> str:
    """Return a handler's name, or a 404."""
    row = db.execute(
        "SELECT name FROM handlers WHERE handler_id = ?", [handler_id]
    ).fetchone()
    if row is None:
        raise HTTPException(404, f"There is no handler {handler_id}.")
    return row["name"]


def add_decision(
    db: sqlite3.Connection,
    claim_id: str,
    decided_by: str,
    new: NewDecision,
    reasons_tr: str,
) -> None:
    """Record a decision, which stands until another one follows it."""
    db.execute(
        """INSERT INTO decisions
        (claim_id, decided_by, decision, payout, reasons, reasons_tr,
        policy_section, decided_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
        [
            claim_id,
            decided_by,
            new.decision,
            new.payout,
            new.reasons,
            reasons_tr,
            new.policy_section,
            now(),
        ],
    )


def decide(db: sqlite3.Connection, claim_id: str, new: AgentDecision) -> None:
    """Record the agent's decision. A payout over the limit waits for sign-off."""
    over_limit = new.payout > load("company")["payout_approval_limit"]
    state = "waiting_for_sign_off" if over_limit else "decided"
    move(db, claim_id, "in_progress", state)
    add_decision(db, claim_id, AGENT, new, new.reasons_tr)


def pay(db: sqlite3.Connection, claim_id: str, amount: float) -> None:
    """Pay an approved claim once, in full, with a sign-off if it's over the limit."""
    row = find(db, claim_id)
    made = decisions(db, claim_id)
    if not made or made[-1]["decision"] != "approve":
        raise HTTPException(409, f"{claim_id} is not approved, so it can't be paid.")
    if row["paid_amount"] is not None:
        raise HTTPException(409, f"{claim_id} is already paid.")
    payout = made[-1]["payout"]
    limit = load("company")["payout_approval_limit"]
    if payout > limit and row["signed_off_by"] is None:
        raise HTTPException(
            409,
            f"The payout is over ${limit:,.2f}, so the payment waits "
            "until a handler signs off.",
        )
    if amount != payout:
        raise HTTPException(409, f"The approved payout is ${payout:,.2f}.")
    db.execute(
        "UPDATE claims SET paid_amount = ?, paid_at = ? WHERE claim_id = ?",
        [amount, now(), claim_id],
    )


def sign_off(db: sqlite3.Connection, claim_id: str, handler_id: str) -> None:
    """Sign off a claim over the limit and pay it."""
    name = handler_name(db, handler_id)
    move(db, claim_id, "waiting_for_sign_off", "decided")
    db.execute(
        "UPDATE claims SET signed_off_by = ? WHERE claim_id = ?", [name, claim_id]
    )
    pay(db, claim_id, decisions(db, claim_id)[-1]["payout"])


def change_decision(
    db: sqlite3.Connection, claim_id: str, handler_id: str, new: NewDecision
) -> None:
    """Replace the decision on an unpaid claim. A handler's approval is paid."""
    row = find(db, claim_id)
    name = handler_name(db, handler_id)
    if row["state"] not in {"waiting_for_sign_off", "decided"}:
        raise HTTPException(409, f"{claim_id} has no decision to change yet.")
    if row["paid_amount"] is not None:
        raise HTTPException(409, f"{claim_id} is paid, so its decision is final.")
    approved = new.decision == "approve"
    db.execute(
        "UPDATE claims SET state = 'decided', signed_off_by = ? WHERE claim_id = ?",
        [name if approved else None, claim_id],
    )
    add_decision(db, claim_id, name, new, new.reasons)
    if approved:
        pay(db, claim_id, new.payout)


def add_step(db: sqlite3.Connection, claim_id: str, step: NewStep) -> None:
    """Record something the agent did on a claim."""
    find(db, claim_id)
    db.execute(
        """INSERT INTO steps (claim_id, thread_id, title, detail, created_at)
        VALUES (?, ?, ?, ?, ?)""",
        [claim_id, step.thread_id, step.title, step.detail, now()],
    )


def steps(db: sqlite3.Connection, claim_id: str) -> list[Step]:
    """Return what the agent did on a claim, in order."""
    find(db, claim_id)
    rows = db.execute("SELECT * FROM steps WHERE claim_id = ? ORDER BY id", [claim_id])
    return [Step.model_validate(dict(row)) for row in rows]
