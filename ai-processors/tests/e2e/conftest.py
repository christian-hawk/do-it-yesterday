"""E2E Test Configuration

Configures pytest-httpserver to listen on 0.0.0.0 instead of 127.0.0.1
so that Docker containers (via host.docker.internal) can reach the webhook mock server.
"""

import os
import pytest
from pytest_httpserver import HTTPServer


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

    Creates a real HTTP server that LocalStack Lambda can reach using
    host.docker.internal (configured via docker-compose extra_hosts).
    """
    # Configure to accept POST requests to /webhook endpoint
    httpserver.expect_request("/webhook", method="POST").respond_with_json(
        {"received": True}, status=200
    )
    # Make URL accessible from Docker container
    original_url = httpserver.url_for("/webhook")
    # Replace localhost/127.0.0.1/0.0.0.0 with host.docker.internal so Lambda (in separate container in Pro) can reach it
    accessible_url = original_url.replace("localhost", "host.docker.internal").replace("127.0.0.1", "host.docker.internal").replace("0.0.0.0", "host.docker.internal")

    # Store both URLs for testing
    httpserver.accessible_url = accessible_url
    httpserver.local_url = original_url

    return httpserver