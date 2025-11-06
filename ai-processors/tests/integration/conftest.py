"""Integration test configuration and fixtures."""

import os
from pathlib import Path
from dotenv import load_dotenv


def pytest_configure(config):
    """Load .env.integration.test file before running integration tests."""
    # Get the project root directory (2 levels up from this file)
    project_root = Path(__file__).parent.parent.parent
    env_file = project_root / ".env.integration.test"

    if env_file.exists():
        load_dotenv(env_file)
        # Boto3 uses AWS_DEFAULT_REGION, not AWS_REGION
        if 'AWS_REGION' in os.environ and 'AWS_DEFAULT_REGION' not in os.environ:
            os.environ['AWS_DEFAULT_REGION'] = os.environ['AWS_REGION']
        print(f"\n✓ Loaded integration test environment from {env_file}")
    else:
        print(f"\n⚠ Warning: .env.integration.test file not found at {env_file}")
