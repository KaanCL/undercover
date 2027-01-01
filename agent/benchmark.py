"""Run benchmarks through the real FastAPI routes on a temporary database."""

from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from fastapi.testclient import TestClient

from agent import main
from backend.main import app


@contextmanager
def isolated_backend() -> Iterator[None]:
    """Route only backend requests in this CLI process to the isolated app."""
    with (
        TemporaryDirectory() as folder,
        patch.dict("os.environ", UNDERCOVER_DB=str(Path(folder) / "benchmark.db")),
        TestClient(app),
        patch.object(main, "backend", lambda: TestClient(app)),
    ):
        yield
