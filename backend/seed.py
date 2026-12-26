"""Reset the database to UnderCover's records: uv run -m backend.seed"""

import json
from pathlib import Path
from typing import Any

from backend import db

DATA = Path(__file__).parent.parent / "data"

TABLES = {
    "plans": "plan TEXT PRIMARY KEY, record TEXT NOT NULL",
    "policies": "policy_id TEXT PRIMARY KEY, record TEXT NOT NULL",
    "customers": "customer_id TEXT PRIMARY KEY, record TEXT NOT NULL",
    "handlers": "handler_id TEXT PRIMARY KEY, name TEXT NOT NULL",
    "claims": """
        claim_id TEXT PRIMARY KEY,
        record TEXT NOT NULL,
        state TEXT NOT NULL DEFAULT 'waiting',
        signed_off_by TEXT,
        paid_amount REAL,
        paid_at TEXT""",
    "decisions": """
        id INTEGER PRIMARY KEY,
        claim_id TEXT NOT NULL,
        decided_by TEXT NOT NULL,
        decision TEXT NOT NULL,
        payout REAL NOT NULL,
        reasons TEXT NOT NULL,
        reasons_tr TEXT NOT NULL,
        policy_section TEXT NOT NULL,
        decided_at TEXT NOT NULL""",
    "steps": """
        id INTEGER PRIMARY KEY,
        claim_id TEXT NOT NULL,
        thread_id TEXT NOT NULL,
        title TEXT NOT NULL,
        detail TEXT NOT NULL,
        created_at TEXT NOT NULL""",
}


def load(name: str) -> Any:
    """Read one of the business data files."""
    return json.loads((DATA / f"{name}.json").read_text(encoding="utf-8"))


def seed() -> None:
    """Recreate every table and load the records."""
    with db.transaction() as connection:
        for table, columns in TABLES.items():
            connection.execute(f"DROP TABLE IF EXISTS {table}")
            connection.execute(f"CREATE TABLE {table} ({columns})")
        connection.executemany(
            "INSERT INTO plans VALUES (?, ?)",
            [(plan["plan"], json.dumps(plan)) for plan in load("plans")["plans"]],
        )
        connection.executemany(
            "INSERT INTO policies VALUES (?, ?)",
            [(policy["policy_id"], json.dumps(policy)) for policy in load("policies")],
        )
        connection.executemany(
            "INSERT INTO customers VALUES (?, ?)",
            [(cust["customer_id"], json.dumps(cust)) for cust in load("customers")],
        )
        connection.executemany(
            "INSERT INTO handlers VALUES (?, ?)",
            [(handler["handler_id"], handler["name"]) for handler in load("handlers")],
        )
        connection.executemany(
            "INSERT INTO claims (claim_id, record) VALUES (?, ?)",
            [(claim["claim_id"], json.dumps(claim)) for claim in load("claims")],
        )


if __name__ == "__main__":
    seed()
    print("The database is reset. Every claim is waiting.")
