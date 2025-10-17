"""Unit tests for shared utilities."""

import os
import json
import pytest
from datetime import datetime
from unittest.mock import patch


def test_config_loads_environment_variables():
    """Test that config utility loads all required environment variables."""
    from src.shared.utils.config import get_config

    with patch.dict(os.environ, {
        'AWS_ENDPOINT_URL': 'http://localhost:4566',
        'AWS_REGION': 'us-east-1',
        'JOBS_TABLE_NAME': 'TestTable',
        'BUCKET_NAME': 'test-bucket',
        'GEMINI_API_KEY': 'test-key-123'
    }):
        config = get_config()
        assert config.aws_endpoint_url == 'http://localhost:4566'
        assert config.aws_region == 'us-east-1'
        assert config.jobs_table_name == 'TestTable'
        assert config.bucket_name == 'test-bucket'
        assert config.gemini_api_key == 'test-key-123'


def test_config_handles_missing_variables():
    """Test that config handles missing optional variables gracefully."""
    from src.shared.utils.config import get_config

    with patch.dict(os.environ, {
        'AWS_REGION': 'us-east-1',
        'JOBS_TABLE_NAME': 'TestTable',
        'BUCKET_NAME': 'test-bucket'
    }, clear=True):
        config = get_config()
        # AWS_ENDPOINT_URL should be None (optional for production)
        assert config.aws_endpoint_url is None


def test_schema_checksum_consistency():
    """Test that schema checksum produces consistent hashes for same schema."""
    from src.shared.utils.schema_utils import generate_schema_checksum

    schema = {
        "type": "object",
        "properties": {
            "name": {"type": "string"},
            "age": {"type": "number"}
        }
    }

    # Generate checksum twice
    checksum1 = generate_schema_checksum(schema)
    checksum2 = generate_schema_checksum(schema)

    # Should be identical
    assert checksum1 == checksum2
    assert checksum1.startswith("sha256:")


def test_schema_checksum_key_order_independence():
    """Test that schema checksum is independent of key order."""
    from src.shared.utils.schema_utils import generate_schema_checksum

    schema1 = {"name": "John", "age": 30}
    schema2 = {"age": 30, "name": "John"}

    # Should produce same checksum regardless of key order
    assert generate_schema_checksum(schema1) == generate_schema_checksum(schema2)


def test_schema_checksum_different_schemas():
    """Test that different schemas produce different checksums."""
    from src.shared.utils.schema_utils import generate_schema_checksum

    schema1 = {"name": "John"}
    schema2 = {"name": "Jane"}

    assert generate_schema_checksum(schema1) != generate_schema_checksum(schema2)


def test_timestamp_generation_iso8601_format():
    """Test that timestamp utility generates valid ISO 8601 format."""
    from src.shared.utils.time_utils import get_current_timestamp

    timestamp = get_current_timestamp()

    # Should end with 'Z' for UTC
    assert timestamp.endswith('Z')

    # Should be parseable as ISO 8601
    parsed = datetime.fromisoformat(timestamp.replace('Z', '+00:00'))
    assert isinstance(parsed, datetime)


def test_timestamp_parsing():
    """Test that timestamp utility can parse ISO 8601 timestamps."""
    from src.shared.utils.time_utils import parse_timestamp

    iso_timestamp = "2025-09-30T10:00:00Z"
    parsed = parse_timestamp(iso_timestamp)

    assert isinstance(parsed, datetime)
    assert parsed.year == 2025
    assert parsed.month == 9
    assert parsed.day == 30


def test_id_generator_produces_unique_ids():
    """Test that ID generator produces unique job IDs."""
    from src.shared.utils.id_generator import generate_job_id

    id1 = generate_job_id()
    id2 = generate_job_id()

    # Should be strings
    assert isinstance(id1, str)
    assert isinstance(id2, str)

    # Should be non-empty
    assert len(id1) > 0
    assert len(id2) > 0

    # Should be unique
    assert id1 != id2


def test_logger_outputs_json_format():
    """Test that logger outputs structured JSON logs."""
    from src.shared.utils.logger import get_logger
    import io
    import logging

    # Create a string buffer to capture log output
    log_stream = io.StringIO()
    handler = logging.StreamHandler(log_stream)

    logger = get_logger("test_module")
    logger.addHandler(handler)
    logger.setLevel(logging.INFO)

    # Log a message with job_id context
    logger.info("Test message", extra={"job_id": "test123"})

    # Get the logged output
    log_output = log_stream.getvalue()

    # Should be valid JSON
    try:
        log_data = json.loads(log_output.strip())
        assert "message" in log_data
        assert "level" in log_data
        assert "timestamp" in log_data
        # job_id should be included if passed as extra
        assert "job_id" in log_data or "jobId" in log_data
    except json.JSONDecodeError:
        pytest.fail("Logger output is not valid JSON")


def test_logger_includes_job_id_when_provided():
    """Test that logger includes jobId in log entries when provided."""
    from src.shared.utils.logger import get_logger
    import io
    import logging

    log_stream = io.StringIO()
    handler = logging.StreamHandler(log_stream)

    logger = get_logger("test_module")
    logger.addHandler(handler)
    logger.setLevel(logging.INFO)

    logger.info("Processing job", extra={"job_id": "abc123"})

    log_output = log_stream.getvalue()
    log_data = json.loads(log_output.strip())

    # Verify job_id is present
    assert log_data.get("job_id") == "abc123" or log_data.get("jobId") == "abc123"
