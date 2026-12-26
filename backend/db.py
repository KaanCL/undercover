"""The SQLite database."""

import os
import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

DEFAULT_PATH = Path(__file__).parent / "undercover.db"


def path() -> Path:
    """Return the database file, which UNDERCOVER_DB overrides."""
    return Path(os.getenv("UNDERCOVER_DB", str(DEFAULT_PATH)))


@contextmanager
def transaction() -> Iterator[sqlite3.Connection]:
    """Open the database for one transaction, undone if the block raises."""
    connection = sqlite3.connect(path(), isolation_level=None)
    connection.row_factory = sqlite3.Row
    try:
        connection.execute("BEGIN IMMEDIATE")
        yield connection
        connection.execute("COMMIT")
    finally:
        connection.close()
