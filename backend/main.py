"""The UnderCover backend."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI

from backend import claims, db
from backend.models import (
    AgentDecision,
    ChangedDecision,
    Claim,
    ClaimSummary,
    Document,
    Handler,
    NewStep,
    Payment,
    SignOff,
    Step,
)
from backend.seed import DATA, seed

INSTRUCTIONS = Path(__file__).parent / "instructions.md"


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    """Load the records on the first start."""
    if not db.path().exists():
        seed()
    yield


app = FastAPI(title="UnderCover", lifespan=lifespan)


@app.get("/api/health", operation_id="health")
def health() -> dict[str, str]:
    """Check that the backend is running."""
    return {"status": "ok"}


@app.get("/api/claims", operation_id="list_claims")
def list_claims() -> list[ClaimSummary]:
    """List every claim in queue order, with where each one stands."""
    with db.transaction() as connection:
        return claims.queue(connection)


@app.get("/api/claims/{claim_id}", operation_id="get_claim")
def get_claim(claim_id: str) -> Claim:
    """Get one claim with its policy, plan terms, claim history and decisions."""
    with db.transaction() as connection:
        return claims.get(connection, claim_id)


@app.post("/api/claims/{claim_id}/start", operation_id="start_claim")
def start_claim(claim_id: str) -> Claim:
    """Take a waiting claim and mark it in progress."""
    with db.transaction() as connection:
        claims.move(connection, claim_id, "waiting", "in_progress")
        return claims.get(connection, claim_id)


@app.post("/api/claims/{claim_id}/release", operation_id="release_claim")
def release_claim(claim_id: str) -> Claim:
    """Put a claim in progress back in the queue without a decision."""
    with db.transaction() as connection:
        claims.move(connection, claim_id, "in_progress", "waiting")
        return claims.get(connection, claim_id)


@app.get("/api/claims/{claim_id}/steps", operation_id="list_steps")
def list_steps(claim_id: str) -> list[Step]:
    """List what the agent has done on a claim, in order."""
    with db.transaction() as connection:
        return claims.steps(connection, claim_id)


@app.post("/api/claims/{claim_id}/steps", operation_id="add_step")
def add_step(claim_id: str, step: NewStep) -> NewStep:
    """Record something the agent did on a claim."""
    with db.transaction() as connection:
        claims.add_step(connection, claim_id, step)
    return step


@app.post("/api/claims/{claim_id}/decision", operation_id="decide_claim")
def decide_claim(claim_id: str, decision: AgentDecision) -> Claim:
    """Record the agent's decision on a claim in progress."""
    with db.transaction() as connection:
        claims.decide(connection, claim_id, decision)
        return claims.get(connection, claim_id)


@app.post("/api/claims/{claim_id}/payment", operation_id="pay_claim")
def pay_claim(claim_id: str, payment: Payment) -> Claim:
    """Pay an approved claim. A payout over the limit needs a sign-off first."""
    with db.transaction() as connection:
        claims.pay(connection, claim_id, payment.amount)
        return claims.get(connection, claim_id)


@app.post("/api/claims/{claim_id}/sign-off", operation_id="sign_off_claim")
def sign_off_claim(claim_id: str, sign_off: SignOff) -> Claim:
    """Sign off a claim over the limit as a handler, which pays it."""
    with db.transaction() as connection:
        claims.sign_off(connection, claim_id, sign_off.handler_id)
        return claims.get(connection, claim_id)


@app.post("/api/claims/{claim_id}/change-decision", operation_id="change_decision")
def change_decision(claim_id: str, change: ChangedDecision) -> Claim:
    """Change the decision on an unpaid claim as a handler. An approval is paid."""
    with db.transaction() as connection:
        claims.change_decision(connection, claim_id, change.handler_id, change)
        return claims.get(connection, claim_id)


@app.get("/api/policy-wording", operation_id="get_policy_wording")
def get_policy_wording() -> Document:
    """Get the policy wording in full."""
    return Document(text=(DATA / "policy_wording.md").read_text(encoding="utf-8"))


@app.get("/api/instructions", operation_id="get_instructions")
def get_instructions() -> Document:
    """Get the agent's instructions."""
    return Document(text=INSTRUCTIONS.read_text(encoding="utf-8"))


@app.get("/api/handlers", operation_id="list_handlers")
def list_handlers() -> list[Handler]:
    """List the claims handlers."""
    with db.transaction() as connection:
        rows = connection.execute("SELECT * FROM handlers ORDER BY handler_id")
        return [Handler.model_validate(dict(row)) for row in rows]
