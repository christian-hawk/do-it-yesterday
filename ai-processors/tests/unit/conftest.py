import os
import pytest

os.environ.setdefault("BUCKET_NAME", "any-mocked-bucket")


@pytest.fixture(autouse=True)
def _bucket_env(monkeypatch):
    monkeypatch.setenv("BUCKET_NAME", "any-mocked-bucket")


