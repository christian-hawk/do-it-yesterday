"""Integration tests for LLM validation and retry flow.

Tests the complete validation flow with real Lambda invocations:
- Validation failures trigger retries
- Retry loop with feedback to LLM
- Maximum retry limit (2 retries = 3 total attempts)
- LOW_CONFIDENCE status when max retries reached
"""

import json
import os
import boto3
import pytest

LOCALSTACK_ENDPOINT = os.environ.get('AWS_ENDPOINT_URL', 'http://localhost:4566')
BUCKET_NAME = os.environ.get('BUCKET_NAME', 'doc-pipe-poc-bucket')
AWS_REGION = os.environ.get('AWS_REGION', 'us-east-1')


@pytest.fixture
def s3_client():
    """Create S3 client for integration tests."""
    return boto3.client('s3', endpoint_url=LOCALSTACK_ENDPOINT, region_name=AWS_REGION)


@pytest.fixture
def lambda_client():
    """Create Lambda client for integration tests."""
    return boto3.client('lambda', endpoint_url=LOCALSTACK_ENDPOINT, region_name=AWS_REGION)


@pytest.fixture
def strict_schema():
    """Schema with strict requirements that will likely fail validation."""
    return {
        "type": "object",
        "required": ["document_id", "total_amount", "line_items"],
        "properties": {
            "document_id": {
                "type": "string",
                "pattern": "^INV-[0-9]{8}$"
            },
            "total_amount": {
                "type": "number",
                "minimum": 1000,
                "maximum": 2000
            },
            "line_items": {
                "type": "array",
                "minItems": 5,
                "items": {
                    "type": "object",
                    "required": ["item_code", "quantity", "price"],
                    "properties": {
                        "item_code": {
                            "type": "string",
                            "pattern": "^PROD-[0-9]{4}$"
                        },
                        "quantity": {
                            "type": "integer",
                            "minimum": 1
                        },
                        "price": {
                            "type": "number",
                            "minimum": 0
                        }
                    }
                }
            }
        }
    }


def test_validation_task_rejects_invalid_data(s3_client, lambda_client, strict_schema):
    """Test that validation task correctly identifies schema violations."""
    job_id = "test-validation-reject"
    
    # Upload mock extracted data that will fail validation
    extracted_data = {
        "document_id": "12345",  # Missing INV- prefix and not 8 digits
        "total_amount": 350.0,   # Outside 1000-2000 range
        "line_items": [          # Only 2 items, needs 5
            {"item_code": "A", "quantity": 1, "price": 100},
            {"item_code": "B", "quantity": 1, "price": 250}
        ]
    }
    
    result_key = f"results/{job_id}/extracted-data.json"
    s3_client.put_object(
        Bucket=BUCKET_NAME,
        Key=result_key,
        Body=json.dumps(extracted_data)
    )
    
    # Invoke validation Lambda
    event = {
        "jobId": job_id,
        "schema": strict_schema,
        "llmResult": {
            "s3_result_key": result_key
        },
        "retryCount": 0
    }
    
    response = lambda_client.invoke(
        FunctionName="llm-validation-task",
        InvocationType="RequestResponse",
        Payload=json.dumps(event)
    )
    
    result = json.loads(response['Payload'].read())
    
    # Should indicate retry needed
    assert result["shouldRetry"] is True
    assert "errors" in result
    assert len(result["errors"]) > 0

    # Check that errors are descriptive (should have pattern mismatch, range error, etc)
    error_paths = [e["path"] for e in result["errors"]]
    assert "$.document_id" in error_paths
    assert "$.total_amount" in error_paths
    assert "$.line_items" in error_paths


def test_validation_max_retries_returns_low_confidence(s3_client, lambda_client, strict_schema):
    """Test that after max retries, validation returns LOW_CONFIDENCE."""
    job_id = "test-max-retries"
    
    # Upload data that will fail validation
    extracted_data = {
        "document_id": "INVALID",
        "total_amount": 100,  # Too low
        "line_items": []      # Empty array
    }
    
    result_key = f"results/{job_id}/extracted-data.json"
    s3_client.put_object(
        Bucket=BUCKET_NAME,
        Key=result_key,
        Body=json.dumps(extracted_data)
    )
    
    # Invoke with retryCount=2 (3rd attempt, last retry)
    event = {
        "jobId": job_id,
        "schema": strict_schema,
        "llmResult": {
            "s3_result_key": result_key
        },
        "retryCount": 2
    }
    
    response = lambda_client.invoke(
        FunctionName="llm-validation-task",
        InvocationType="RequestResponse",
        Payload=json.dumps(event)
    )
    
    result = json.loads(response['Payload'].read())
    
    # Should NOT retry, return LOW_CONFIDENCE
    assert result["shouldRetry"] is False
    assert result["validation_status"] == "LOW_CONFIDENCE"
    assert result["validation_error"] is not None
    # Error message contains formatted validation errors
    assert "$." in result["validation_error"]  # Has JSON path format


def test_validation_returns_correct_retry_decision(s3_client, lambda_client, strict_schema):
    """Test that validation makes correct retry decisions based on retry count."""
    job_id = "test-retry-decision"

    # Upload invalid data
    extracted_data = {"document_id": "BAD", "total_amount": 50, "line_items": []}
    result_key = f"results/{job_id}/extracted-data.json"
    s3_client.put_object(
        Bucket=BUCKET_NAME,
        Key=result_key,
        Body=json.dumps(extracted_data)
    )

    # Test retry on first attempt (retryCount=0)
    event_first = {
        "jobId": job_id,
        "schema": strict_schema,
        "llmResult": {"s3_result_key": result_key},
        "retryCount": 0
    }

    response_first = lambda_client.invoke(
        FunctionName="llm-validation-task",
        InvocationType="RequestResponse",
        Payload=json.dumps(event_first)
    )
    result_first = json.loads(response_first['Payload'].read())

    # Should retry on first failure
    assert result_first["shouldRetry"] is True
    assert "errors" in result_first

    # Test retry on second attempt (retryCount=1)
    event_second = {
        "jobId": job_id,
        "schema": strict_schema,
        "llmResult": {"s3_result_key": result_key},
        "retryCount": 1
    }

    response_second = lambda_client.invoke(
        FunctionName="llm-validation-task",
        InvocationType="RequestResponse",
        Payload=json.dumps(event_second)
    )
    result_second = json.loads(response_second['Payload'].read())

    # Should still retry on second failure
    assert result_second["shouldRetry"] is True

    # Test final attempt (retryCount=2)
    event_final = {
        "jobId": job_id,
        "schema": strict_schema,
        "llmResult": {"s3_result_key": result_key},
        "retryCount": 2
    }

    response_final = lambda_client.invoke(
        FunctionName="llm-validation-task",
        InvocationType="RequestResponse",
        Payload=json.dumps(event_final)
    )
    result_final = json.loads(response_final['Payload'].read())

    # Should NOT retry on third failure - return LOW_CONFIDENCE
    assert result_final["shouldRetry"] is False
    assert result_final["validation_status"] == "LOW_CONFIDENCE"


def test_validation_formats_errors_for_llm_retry(s3_client, lambda_client, strict_schema):
    """Test that validation errors are formatted for LLM consumption."""
    job_id = "test-error-format"
    
    # Create data with multiple validation errors
    extracted_data = {
        "document_id": "BAD",        # Pattern mismatch
        "total_amount": "not a number",  # Type error
        "line_items": None           # Type error
    }
    
    result_key = f"results/{job_id}/extracted-data.json"
    s3_client.put_object(
        Bucket=BUCKET_NAME,
        Key=result_key,
        Body=json.dumps(extracted_data)
    )
    
    event = {
        "jobId": job_id,
        "schema": strict_schema,
        "llmResult": {"s3_result_key": result_key},
        "retryCount": 0
    }
    
    response = lambda_client.invoke(
        FunctionName="llm-validation-task",
        InvocationType="RequestResponse",
        Payload=json.dumps(event)
    )
    
    result = json.loads(response['Payload'].read())
    
    # Check error format
    assert "errors" in result
    errors = result["errors"]

    # Each error should have path and message
    for error in errors:
        assert "path" in error
        assert "message" in error
        assert error["path"].startswith("$")  # JSON path format

    # Should limit to 5 errors
    assert len(errors) <= 5
