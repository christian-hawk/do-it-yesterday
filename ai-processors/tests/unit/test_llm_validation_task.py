import json
from unittest.mock import patch
from src.lambdas.llm_validation_task.handler import (
    validate_against_schema,
    format_validation_errors
)


def test_format_single_error():
    errors = [{"path": "$.name", "message": "Missing required field"}]
    formatted = format_validation_errors(errors)

    assert "$.name" in formatted
    assert "Missing required field" in formatted


def test_format_multiple_errors():
    errors = [
        {"path": "$.name", "message": "Missing required field"},
        {"path": "$.age", "message": "Expected number, got string"}
    ]
    formatted = format_validation_errors(errors)

    assert "$.name" in formatted
    assert "Missing required field" in formatted
    assert "$.age" in formatted
    assert "Expected number, got string" in formatted


def test_format_more_than_30_errors():
    errors = [
        {"path": "$.field1", "message": "Error 1"},
        {"path": "$.field2", "message": "Error 2"},
        {"path": "$.field3", "message": "Error 3"},
        {"path": "$.field4", "message": "Error 4"},
        {"path": "$.field5", "message": "Error 5"},
        {"path": "$.field6", "message": "Error 6"},
        {"path": "$.field7", "message": "Error 7"},
        {"path": "$.field8", "message": "Error 8"},
        {"path": "$.field9", "message": "Error 9"},
        {"path": "$.field10", "message": "Error 10"},
        {"path": "$.field11", "message": "Error 11"},
        {"path": "$.field12", "message": "Error 12"},
        {"path": "$.field13", "message": "Error 13"},
        {"path": "$.field14", "message": "Error 14"},
        {"path": "$.field15", "message": "Error 15"},
        {"path": "$.field16", "message": "Error 16"},
        {"path": "$.field17", "message": "Error 17"},
        {"path": "$.field18", "message": "Error 18"},
        {"path": "$.field19", "message": "Error 19"},
        {"path": "$.field20", "message": "Error 20"},
        {"path": "$.field21", "message": "Error 21"},
        {"path": "$.field22", "message": "Error 22"},
        {"path": "$.field23", "message": "Error 23"},
        {"path": "$.field24", "message": "Error 24"},
        {"path": "$.field25", "message": "Error 25"},
        {"path": "$.field26", "message": "Error 26"},
        {"path": "$.field27", "message": "Error 27"},
        {"path": "$.field28", "message": "Error 28"},
        {"path": "$.field29", "message": "Error 29"},
        {"path": "$.field30", "message": "Error 30"},
        {"path": "$.field31", "message": "Error 31"},
        {"path": "$.field32", "message": "Error 32"},
        {"path": "$.field33", "message": "Error 33"},
        {"path": "$.field34", "message": "Error 34"},
        {"path": "$.field35", "message": "Error 35"},
        {"path": "$.field36", "message": "Error 36"},
        {"path": "$.field37", "message": "Error 37"},
        {"path": "$.field38", "message": "Error 38"},
    ]
    formatted = format_validation_errors(errors)

    assert "$.field1" in formatted
    assert "$.field5" in formatted
    assert "$.field19" in formatted
    assert "$.field36" not in formatted
    assert "$.field31" not in formatted
    assert "... and 8 more errors" in formatted


def test_format_empty_errors():
    errors = []
    formatted = format_validation_errors(errors)

    assert formatted == ""


def test_validate_against_schema_valid():
    schema = {
        "type": "object",
        "properties": {
            "name": {"type": "string"},
            "age": {"type": "number"}
        },
        "required": ["name"]
    }
    data = {"name": "John", "age": 30}

    is_valid, errors = validate_against_schema(data, schema)

    assert is_valid is True
    assert errors == []


def test_validate_against_schema_invalid_type():
    schema = {
        "type": "object",
        "properties": {
            "name": {"type": "string"},
            "age": {"type": "number"}
        },
        "required": ["name"]
    }
    data = {"name": "John", "age": "thirty"}

    is_valid, errors = validate_against_schema(data, schema)

    assert is_valid is False
    assert len(errors) == 1
    assert errors[0]["path"] == "$.age"
    assert "number" in errors[0]["message"].lower() or "string" in errors[0]["message"].lower()


def test_validate_against_schema_missing_required():
    schema = {
        "type": "object",
        "properties": {
            "name": {"type": "string"},
            "age": {"type": "number"}
        },
        "required": ["name"]
    }
    data = {"age": 30}

    is_valid, errors = validate_against_schema(data, schema)

    assert is_valid is False
    assert len(errors) == 1
    assert errors[0]["path"] == "$"
    assert "name" in errors[0]["message"].lower() and "required" in errors[0]["message"].lower()


def test_lambda_handler_valid_data(mock_s3_service):
    """Test handler returns VALID for valid data."""
    from src.lambdas.llm_validation_task.handler import lambda_handler

    valid_data = {"name": "John", "age": 30}
    mock_s3_service.download.return_value = json.dumps(valid_data)

    event = {
        "jobId": "test123",
        "schema": {
            "type": "object",
            "properties": {
                "name": {"type": "string"},
                "age": {"type": "number"}
            },
            "required": ["name"]
        },
        "llmResult": {
            "s3_result_key": "results/test123/data.json"
        },
        "retryCount": 0
    }

    with patch('src.lambdas.llm_validation_task.handler.S3Service', return_value=mock_s3_service):
        result = lambda_handler(event, None)

    assert result["validation_status"] == "VALID"
    assert result["shouldRetry"] is False
    assert result.get("validation_error") is None


def test_lambda_handler_should_retry(mock_s3_service):
    """Test handler returns shouldRetry for invalid data with retries available."""
    from src.lambdas.llm_validation_task.handler import lambda_handler

    invalid_data = {"age": "thirty"}
    mock_s3_service.download.return_value = json.dumps(invalid_data)

    event = {
        "jobId": "test123",
        "schema": {
            "type": "object",
            "properties": {
                "name": {"type": "string"},
                "age": {"type": "number"}
            },
            "required": ["name"]
        },
        "llmResult": {
            "s3_result_key": "results/test123/data.json"
        },
        "retryCount": 1
    }

    with patch('src.lambdas.llm_validation_task.handler.S3Service', return_value=mock_s3_service):
        result = lambda_handler(event, None)

    assert result["shouldRetry"] is True
    assert "errors" in result
    assert len(result["errors"]) > 0
    # validation_status can be LOW_CONFIDENCE even when shouldRetry is True
    assert result.get("validation_status") in [None, "LOW_CONFIDENCE"]


def test_lambda_handler_low_confidence(mock_s3_service):
    """Test handler returns LOW_CONFIDENCE after max retries."""
    from src.lambdas.llm_validation_task.handler import lambda_handler

    invalid_data = {"age": "thirty"}
    mock_s3_service.download.return_value = json.dumps(invalid_data)

    event = {
        "jobId": "test123",
        "schema": {
            "type": "object",
            "properties": {
                "name": {"type": "string"},
                "age": {"type": "number"}
            },
            "required": ["name"]
        },
        "llmResult": {
            "s3_result_key": "results/test123/data.json"
        },
        "retryCount": 2
    }

    with patch('src.lambdas.llm_validation_task.handler.S3Service', return_value=mock_s3_service):
        result = lambda_handler(event, None)

    assert result["validation_status"] == "LOW_CONFIDENCE"
    assert result["shouldRetry"] is False
    assert result["validation_error"] is not None
    assert len(result["validation_error"]) > 0
