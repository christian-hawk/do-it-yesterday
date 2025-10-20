"""Integration tests for conversation session tracking.

Tests that complete LLM conversation history is stored in S3:
- All retry attempts captured
- System and user prompts recorded
- LLM responses saved
- Token usage tracked per attempt
- Cumulative metrics calculated
"""

import json
import os
import boto3
import pytest
from unittest.mock import patch, Mock
from uuid import uuid4

LOCALSTACK_ENDPOINT = os.environ.get('AWS_ENDPOINT_URL', 'http://localhost:4566')
BUCKET_NAME = os.environ.get('BUCKET_NAME', 'doc-pipe-poc-bucket')
AWS_REGION = os.environ.get('AWS_REGION', 'us-east-1')

s3_client = boto3.client('s3', endpoint_url=LOCALSTACK_ENDPOINT, region_name=AWS_REGION)
lambda_client = boto3.client('lambda', endpoint_url=LOCALSTACK_ENDPOINT, region_name=AWS_REGION)


@pytest.fixture(autouse=True)
def mock_gemini_api():
    """Mock Gemini API responses for all tests in this module."""
    mock_response = Mock()
    mock_response.status_code = 200
    mock_response.json.return_value = {
        "candidates": [{
            "content": {
                "parts": [{
                    "text": '{"invoice_number": "INV-001", "total": 100.00}'
                }]
            }
        }],
        "usageMetadata": {
            "promptTokenCount": 100,
            "candidatesTokenCount": 50
        }
    }

    with patch('requests.post', return_value=mock_response):
        yield


@pytest.fixture
def simple_schema():
    """Simple schema for testing."""
    return {
        "type": "object",
        "required": ["invoice_number", "total"],
        "properties": {
            "invoice_number": {"type": "string"},
            "total": {"type": "number"}
        }
    }


def test_session_created_after_llm_invocation(simple_schema):
    """Test that session file is created in S3 after LLM task runs."""
    job_id = f"test-session-{uuid4().hex[:8]}"

    # Create mock OCR result in S3
    ocr_result_key = f"ocr-results/{job_id}/textract-raw.json"
    ocr_data = {
        "markdown_text": "INVOICE\nInvoice Number: INV-001\nTotal: $100.00",
        "confidence": 99.5
    }
    s3_client.put_object(
        Bucket=BUCKET_NAME,
        Key=ocr_result_key,
        Body=json.dumps(ocr_data)
    )

    # Invoke LLM Lambda
    event = {
        "jobId": job_id,
        "schema": simple_schema,
        "ocrResult": {
            "s3_raw_result_key": ocr_result_key
        },
        "retryCount": 0
    }

    response = lambda_client.invoke(
        FunctionName="llm-task",
        InvocationType="RequestResponse",
        Payload=json.dumps(event)
    )

    result = json.loads(response['Payload'].read())

    # Verify session key in response
    assert "s3_session_key" in result
    session_key = result["s3_session_key"]
    assert session_key == f"sessions/{job_id}/conversation.json"

    # Verify session file exists in S3
    session_obj = s3_client.get_object(Bucket=BUCKET_NAME, Key=session_key)
    session_data = json.loads(session_obj['Body'].read())

    # Verify session structure
    assert session_data["jobId"] == job_id
    assert "schema" in session_data
    assert "attempts" in session_data
    assert len(session_data["attempts"]) == 1

    # Verify first attempt
    attempt = session_data["attempts"][0]
    assert attempt["attemptNumber"] == 1
    assert "timestamp" in attempt
    assert "systemPrompt" in attempt
    assert "userPrompt" in attempt
    assert "response" in attempt
    assert "tokenUsage" in attempt
    assert "processingTimeSeconds" in attempt


def test_session_accumulates_retry_attempts(simple_schema):
    """Test that session file accumulates multiple retry attempts."""
    job_id = f"test-session-{uuid4().hex[:8]}"

    # Create mock OCR result
    ocr_result_key = f"ocr-results/{job_id}/textract-raw.json"
    ocr_data = {
        "markdown_text": "INVOICE\nInvoice Number: INV-001\nTotal: $100.00",
        "confidence": 99.5
    }
    s3_client.put_object(
        Bucket=BUCKET_NAME,
        Key=ocr_result_key,
        Body=json.dumps(ocr_data)
    )

    # First attempt (retryCount=0)
    event_1 = {
        "jobId": job_id,
        "schema": simple_schema,
        "ocrResult": {"s3_raw_result_key": ocr_result_key},
        "retryCount": 0
    }

    lambda_client.invoke(
        FunctionName="llm-task",
        InvocationType="RequestResponse",
        Payload=json.dumps(event_1)
    )

    # Second attempt (retryCount=1) with validation errors
    validation_errors = [
        {"path": "$.invoice_number", "message": "Invalid format"},
        {"path": "$.total", "message": "Must be positive"}
    ]

    event_2 = {
        "jobId": job_id,
        "schema": simple_schema,
        "ocrResult": {"s3_raw_result_key": ocr_result_key},
        "retryCount": 1,
        "validationErrors": validation_errors
    }

    lambda_client.invoke(
        FunctionName="llm-task",
        InvocationType="RequestResponse",
        Payload=json.dumps(event_2)
    )

    # Get session from S3
    session_key = f"sessions/{job_id}/conversation.json"
    session_obj = s3_client.get_object(Bucket=BUCKET_NAME, Key=session_key)
    session_data = json.loads(session_obj['Body'].read())

    # Verify 2 attempts recorded
    assert len(session_data["attempts"]) == 2

    # Verify attempt numbers
    assert session_data["attempts"][0]["attemptNumber"] == 1
    assert session_data["attempts"][1]["attemptNumber"] == 2

    # Verify retry context in second attempt
    second_prompt = session_data["attempts"][1]["systemPrompt"]
    assert "RETRY ATTEMPT 1/2" in second_prompt
    assert "$.invoice_number" in second_prompt
    assert "Invalid format" in second_prompt


def test_session_tracks_cumulative_metrics(simple_schema):
    """Test that session file tracks cumulative token usage and timing."""
    job_id = f"test-session-{uuid4().hex[:8]}"

    # Create mock OCR result
    ocr_result_key = f"ocr-results/{job_id}/textract-raw.json"
    ocr_data = {
        "markdown_text": "INVOICE\nInvoice Number: INV-001\nTotal: $100.00",
        "confidence": 99.5
    }
    s3_client.put_object(
        Bucket=BUCKET_NAME,
        Key=ocr_result_key,
        Body=json.dumps(ocr_data)
    )

    # Run 2 attempts
    for retry_count in [0, 1]:
        event = {
            "jobId": job_id,
            "schema": simple_schema,
            "ocrResult": {"s3_raw_result_key": ocr_result_key},
            "retryCount": retry_count
        }

        lambda_client.invoke(
            FunctionName="llm-task",
            InvocationType="RequestResponse",
            Payload=json.dumps(event)
        )

    # Get session
    session_key = f"sessions/{job_id}/conversation.json"
    session_obj = s3_client.get_object(Bucket=BUCKET_NAME, Key=session_key)
    session_data = json.loads(session_obj['Body'].read())

    # Verify cumulative metrics exist
    assert "totalProcessingTimeSeconds" in session_data
    assert "totalTokenUsage" in session_data

    # Verify cumulative metrics are sum of attempts
    total_prompt_tokens = sum(a["tokenUsage"]["prompt_tokens"] for a in session_data["attempts"])
    total_completion_tokens = sum(a["tokenUsage"]["completion_tokens"] for a in session_data["attempts"])
    total_processing_time = sum(a["processingTimeSeconds"] for a in session_data["attempts"])

    assert session_data["totalTokenUsage"]["prompt_tokens"] == total_prompt_tokens
    assert session_data["totalTokenUsage"]["completion_tokens"] == total_completion_tokens
    assert abs(session_data["totalProcessingTimeSeconds"] - total_processing_time) < 0.1


def test_session_includes_schema(simple_schema):
    """Test that session file includes the JSON schema used."""
    job_id = f"test-session-{uuid4().hex[:8]}"

    # Create mock OCR result
    ocr_result_key = f"ocr-results/{job_id}/textract-raw.json"
    ocr_data = {
        "markdown_text": "INVOICE\nInvoice Number: INV-001\nTotal: $100.00",
        "confidence": 99.5
    }
    s3_client.put_object(
        Bucket=BUCKET_NAME,
        Key=ocr_result_key,
        Body=json.dumps(ocr_data)
    )

    # Invoke LLM
    event = {
        "jobId": job_id,
        "schema": simple_schema,
        "ocrResult": {"s3_raw_result_key": ocr_result_key},
        "retryCount": 0
    }

    lambda_client.invoke(
        FunctionName="llm-task",
        InvocationType="RequestResponse",
        Payload=json.dumps(event)
    )

    # Get session
    session_key = f"sessions/{job_id}/conversation.json"
    session_obj = s3_client.get_object(Bucket=BUCKET_NAME, Key=session_key)
    session_data = json.loads(session_obj['Body'].read())

    # Verify schema is stored
    assert "schema" in session_data
    assert session_data["schema"] == simple_schema
