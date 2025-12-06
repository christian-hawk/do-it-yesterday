"""E2E Test Configuration

Configures pytest-httpserver to listen on 0.0.0.0 instead of 127.0.0.1
so that Docker containers (via host.docker.internal) can reach the webhook mock server.
"""

import os
from pathlib import Path

import pytest
from dotenv import load_dotenv
from pytest_httpserver import HTTPServer


def pytest_configure(config):
    """Load environment variables from .env file before tests run."""
    env_file = os.environ.get("E2E_ENV_FILE", ".env")
    project_root = Path(__file__).parent.parent.parent
    env_path = project_root / env_file
    if env_path.exists():
        load_dotenv(env_path)


# Required for LocalStack containers to reach the webhook mock server
os.environ["PYTEST_HTTPSERVER_HOST"] = "0.0.0.0"


def httpserver_listen_address():
    """Configure pytest-httpserver to listen on all interfaces.

    This allows Docker containers to connect to the mock webhook server
    via host.docker.internal, which resolves to the Docker bridge gateway IP.

    Without this, the server only listens on 127.0.0.1 (localhost) and
    containers cannot reach it.
    """
    return ("0.0.0.0", 0)  # 0 = random available port


# ==================== FIXTURES ====================

@pytest.fixture
def webhook_server(httpserver: HTTPServer):
    """Mock webhook server for testing webhook delivery.

    Creates a real HTTP server that Lambda can reach:
    - LocalStack: via host.docker.internal
    - Real AWS: via WEBHOOK_PUBLIC_URL (ngrok or similar)
    """
    # Configure to accept POST requests to /webhook endpoint
    httpserver.expect_request("/webhook", method="POST").respond_with_json(
        {"received": True}, status=200
    )

    original_url = httpserver.url_for("/webhook")

    # If WEBHOOK_PUBLIC_URL is set, use it (ngrok or similar for real AWS)
    public_url = os.environ.get("WEBHOOK_PUBLIC_URL")
    if public_url:
        accessible_url = f"{public_url.rstrip('/')}/webhook"
    else:
        # LocalStack: use host.docker.internal
        accessible_url = (
            original_url
            .replace("localhost", "host.docker.internal")
            .replace("127.0.0.1", "host.docker.internal")
            .replace("0.0.0.0", "host.docker.internal")
        )

    # Store both URLs for testing
    httpserver.accessible_url = accessible_url
    httpserver.local_url = original_url

    return httpserver