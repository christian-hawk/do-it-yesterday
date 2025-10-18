"""Unit tests for validation models and contracts."""

import pytest
from src.shared.models.validation_result import (
    ValidationError,
    ValidationResult,
    ConversationAttempt,
    ConversationSession,
)


def test_validation_error_structure():
    """Test ValidationError with path and message creates model correctly."""
    error = ValidationError(
        path="$.name",
        message="Missing required field"
    )

    assert error.path == "$.name"
    assert error.message == "Missing required field"


def test_validation_error_required_fields():
    """Test ValidationError requires both path and message."""
    with pytest.raises(ValueError):
        ValidationError(path="$.name")  # Missing message

    with pytest.raises(ValueError):
        ValidationError(message="Error message")  # Missing path


def test_validation_result_valid_status():
    """Test ValidationResult with VALID status."""
    result = ValidationResult(validation_status="VALID")

    assert result.validation_status == "VALID"
    assert result.validation_error is None


def test_validation_result_low_confidence_status():
    """Test ValidationResult with LOW_CONFIDENCE status."""
    result = ValidationResult(
        validation_status="LOW_CONFIDENCE",
        validation_error="Schema validation failed: missing required field 'client_name'"
    )

    assert result.validation_status == "LOW_CONFIDENCE"
    assert result.validation_error == "Schema validation failed: missing required field 'client_name'"


def test_validation_result_rejects_invalid_status():
    """Test ValidationResult rejects INVALID status - only VALID or LOW_CONFIDENCE allowed."""
    with pytest.raises(ValueError, match="validation_status"):
        ValidationResult(validation_status="INVALID")


def test_conversation_attempt_structure():
    """Test ConversationAttempt with all fields creates model correctly."""
    attempt = ConversationAttempt(
        attempt_number=1,
        timestamp="2025-10-18T10:00:00Z",
        system_prompt="You are a helpful assistant that extracts structured data.",
        user_prompt="Extract the client name from this document.",
        response={"client_name": "Acme Corp"},
        validation_result={"valid": True, "errors": []},
        token_usage={"prompt_tokens": 100, "completion_tokens": 50, "total_tokens": 150},
        processing_time_seconds=1.5
    )

    assert attempt.attempt_number == 1
    assert attempt.timestamp == "2025-10-18T10:00:00Z"
    assert attempt.system_prompt == "You are a helpful assistant that extracts structured data."
    assert attempt.user_prompt == "Extract the client name from this document."
    assert attempt.response == {"client_name": "Acme Corp"}
    assert attempt.validation_result == {"valid": True, "errors": []}
    assert attempt.token_usage == {"prompt_tokens": 100, "completion_tokens": 50, "total_tokens": 150}
    assert attempt.processing_time_seconds == 1.5


def test_conversation_session_structure():
    """Test ConversationSession with job_id, schema, attempts, and aggregations."""
    attempt1 = ConversationAttempt(
        attempt_number=1,
        timestamp="2025-10-18T10:00:00Z",
        system_prompt="Extract data.",
        user_prompt="Get client name.",
        response={"client_name": "Invalid"},
        validation_result={"valid": False, "errors": ["Type error"]},
        token_usage={"prompt_tokens": 100, "completion_tokens": 50, "total_tokens": 150},
        processing_time_seconds=1.2
    )

    attempt2 = ConversationAttempt(
        attempt_number=2,
        timestamp="2025-10-18T10:00:05Z",
        system_prompt="Extract data.",
        user_prompt="Get client name. Previous error: Type error",
        response={"client_name": "Acme Corp"},
        validation_result={"valid": True, "errors": []},
        token_usage={"prompt_tokens": 120, "completion_tokens": 60, "total_tokens": 180},
        processing_time_seconds=1.3
    )

    final_result = ValidationResult(validation_status="VALID")

    session = ConversationSession(
        job_id="job123",
        json_schema={"type": "object", "properties": {"client_name": {"type": "string"}}},
        attempts=[attempt1, attempt2],
        final_result=final_result,
        total_processing_time_seconds=2.5,
        total_token_usage={"prompt_tokens": 220, "completion_tokens": 110, "total_tokens": 330}
    )

    assert session.job_id == "job123"
    assert session.json_schema == {"type": "object", "properties": {"client_name": {"type": "string"}}}
    assert len(session.attempts) == 2
    assert session.attempts[0].attempt_number == 1
    assert session.attempts[1].attempt_number == 2
    assert session.final_result.validation_status == "VALID"
    assert session.total_processing_time_seconds == 2.5
    assert session.total_token_usage["total_tokens"] == 330
