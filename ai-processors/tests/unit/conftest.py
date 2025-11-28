import os
import pytest

os.environ.setdefault("BUCKET_NAME", "test-bucket")
os.environ.setdefault("JOBS_TABLE_NAME", "test-jobs-table")


@pytest.fixture(autouse=True)
def _env(monkeypatch):
    monkeypatch.setenv("BUCKET_NAME", "test-bucket")
    monkeypatch.setenv("JOBS_TABLE_NAME", "test-jobs-table")


