"""Work every waiting claim, or the one named: uv run -m agent CLM-1001"""

import sys
from uuid import uuid4

from agent.main import get, run


def main(claim_ids: list[str]) -> None:
    """Work the claims in order and print how each one ends."""
    waiting = [c["claim_id"] for c in get("/api/claims") if c["state"] == "waiting"]
    for claim_id in claim_ids or waiting:
        print(f"{claim_id}: ", end="", flush=True)
        claim = run(claim_id, str(uuid4()))
        decision = claim["decision"]
        if decision is None:
            print("no decision, back in the queue")
            continue
        paid = "paid" if claim["paid_amount"] else "not paid"
        state = claim["state"].replace("_", " ")
        print(f"{decision['decision']}, ${decision['payout']:,.2f}, {state}, {paid}")


if __name__ == "__main__":
    main(sys.argv[1:])
