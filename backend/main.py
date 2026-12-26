"""The UnderCover backend."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from backend import claims, db
from backend.models import Claim, ClaimSummary, Document, Handler
from backend.seed import DATA, seed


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


@app.get("/api/policy-wording", operation_id="get_policy_wording")
def get_policy_wording() -> Document:
    """Get the policy wording in full."""
    return Document(text=(DATA / "policy_wording.md").read_text(encoding="utf-8"))


@app.get("/api/handlers", operation_id="list_handlers")
def list_handlers() -> list[Handler]:
    """List the claims handlers."""
    with db.transaction() as connection:
        rows = connection.execute("SELECT * FROM handlers ORDER BY handler_id")
        return [Handler.model_validate(dict(row)) for row in rows]
