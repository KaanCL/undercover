"""Reading claims and the rules for changing them."""

import json
import sqlite3
from typing import Any

from fastapi import HTTPException

from backend.models import Claim, ClaimSummary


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
