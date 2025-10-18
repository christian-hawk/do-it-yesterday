"""Unit tests for validation models and contracts."""

import pytest
from src.shared.models.validation_result import ValidationError, ValidationResult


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
