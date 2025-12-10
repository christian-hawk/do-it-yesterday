import os
import pytest

os.environ.setdefault("BUCKET_NAME", "test-bucket")
os.environ.setdefault("JOBS_TABLE_NAME", "test-jobs-table")
os.environ.setdefault("EXTRACTION_STATE_MACHINE_ARN", "arn:aws:states:us-east-1:000000000000:stateMachine:test-extraction")
os.environ.setdefault("CONSOLIDATION_STATE_MACHINE_ARN", "arn:aws:states:us-east-1:000000000000:stateMachine:test-consolidation")


@pytest.fixture(autouse=True)
def _env(monkeypatch):
    monkeypatch.setenv("BUCKET_NAME", "test-bucket")
    monkeypatch.setenv("JOBS_TABLE_NAME", "test-jobs-table")


