"""Unit tests for validation models and contracts."""

import pytest
from src.shared.models.validation_result import (
    ValidationError,
    ValidationResult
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