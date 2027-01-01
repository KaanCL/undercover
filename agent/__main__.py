"""Work one claim or the waiting queue."""

import argparse
import sys
from time import perf_counter
from uuid import uuid4

from agent import main as agent
from agent.benchmark import isolated_backend


def main(argv: list[str]) -> None:
    """Select a provider and optionally time an isolated benchmark."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("claim_id", nargs="?")
    parser.add_argument("--provider", choices=["local", "openrouter"])
    parser.add_argument(
        "--benchmark",
        action="store_true",
        help="Time a fresh test queue without changing dashboard claims",
    )
    args = parser.parse_args(argv)
    if args.benchmark and not args.provider:
        parser.error("--benchmark requires --provider local or --provider openrouter")
    if args.benchmark:
        with isolated_backend():
            work(args.claim_id, args.provider, timed=True)
    else:
        work(args.claim_id, args.provider or "openrouter", timed=False)


def work(claim_id: str | None, provider: str, *, timed: bool) -> None:
    """Process the selected claims sequentially."""
    ids = (
        [claim_id]
        if claim_id
        else [
            c["claim_id"] for c in agent.get("/api/claims") if c["state"] == "waiting"
        ]
    )
    if not ids:
        return
    factory = agent.local_model if provider == "local" else agent.openrouter_model
    total = 0.0
    decided = 0
    for key in ids:
        llm = factory()
        if key == ids[0]:
            print(f"Provider: {provider} ({llm.model_name})", file=sys.stderr)
        print(f"{key}: ", end="", flush=True)
        start = perf_counter()
        claim = agent.run(key, str(uuid4()), llm)
        elapsed = perf_counter() - start
        total += elapsed
        if timed:
            steps = agent.get(f"/api/claims/{key}/steps")
            print(" → ".join(step["title"] for step in steps))
            print(f"{elapsed:.2f}s, ", end="")
        decision = claim["decision"]
        if decision is None:
            print("no decision, back in the queue")
            continue
        decided += 1
        paid = "paid" if claim["paid_amount"] else "not paid"
        state = claim["state"].replace("_", " ")
        print(f"{decision['decision']}, ${decision['payout']:,.2f}, {state}, {paid}")
    if timed:
        print(
            f"Decided {decided}/{len(ids)}, {total:.2f}s total, "
            f"{total / len(ids):.2f}s/claim"
        )


if __name__ == "__main__":
    main(sys.argv[1:])
