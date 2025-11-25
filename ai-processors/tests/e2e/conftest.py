"""E2E Test Configuration

Configures pytest-httpserver to listen on 0.0.0.0 instead of 127.0.0.1
so that Docker containers (via host.docker.internal) can reach the webhook mock server.
"""

import os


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

