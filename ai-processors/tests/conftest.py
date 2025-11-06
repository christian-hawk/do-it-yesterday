"""Shared test fixtures."""

import pytest
from unittest.mock import Mock


@pytest.fixture
def mock_s3_service():
    """Create a mock S3Service for testing."""
    mock = Mock()
    mock.download = Mock()
    mock.upload = Mock()
    mock.generate_url = Mock()
    return mock
