"""Unit tests for Persistence Task Lambda."""

import json
import pytest
from decimal import Decimal
from unittest.mock import Mock, patch, MagicMock


@pytest.fixture
def mock_env(monkeypatch):
    """Set up environment variables for tests."""
    monkeypatch.setenv("JOBS_TABLE_NAME", "test-jobs-table")
    monkeypatch.setenv("BUCKET_NAME", "test-bucket")
    monkeypatch.setenv("AWS_REGION", "us-east-1")
    monkeypatch.setenv("AWS_ENDPOINT_URL", "http://localhost:4566")


@pytest.fixture
def mock_dynamodb_service():
    """Mock DynamoDB service in the handler module."""
    with patch('src.lambdas.persistence_task.handler.dynamodb_service') as mock_ddb:
        yield mock_ddb


@pytest.fixture
def success_event():
    """Sample Step Functions success event."""
    return {
        'jobId': 'test-job-123',
        'ocrResult': {
            'job_id': 'test-job-123',
            'confidence': 97.5,
            's3_raw_result_key': 'ocr-results/test-job-123/textract-raw.json',
            'ocr_processing_time_seconds': 2.5,
            'page_count': 1
        },
        'llmResult': {
            'job_id': 'test-job-123',
            's3_result_key': 'results/test-job-123/extracted-data.json',
            'llm_processing_time_seconds': 5.3,
            'token_usage': {
                'prompt_tokens': 150,
                'completion_tokens': 20
            }
        }
    }


@pytest.fixture
def failure_event():
    """Sample Step Functions failure event."""
    return {
        'jobId': 'test-job-456',
        'workflowStatus': 'FAILED',
        'error': {
            'Error': 'States.TaskFailed',
            'Cause': 'Lambda function failed: Textract error'
        }
    }


@pytest.fixture
def doc_type_validation_event():
    """Sample event with doc type validation failure but valid schema.

    Scenario: Document has wrong title but schema validation passes.
    This represents the case where OCR/LLM should continue despite doc type mismatch.
    """
    return {
        'jobId': 'test-job-doc-type-validation',
        'ocrResult': {
            'job_id': 'test-job-doc-type-validation',
            'confidence': 96.5,
            's3_raw_result_key': 'ocr-results/test/raw.json',
            'ocr_processing_time_seconds': 45.0,
            'page_count': 2
        },
        'llmResult': {
            'job_id': 'test-job-doc-type-validation',
            's3_result_key': 'results/test/data.json',
            's3_session_key': 'sessions/test/conversation.json',
            'llm_processing_time_seconds': 120.0,
            'token_usage': {
                'prompt_tokens': 800,
                'completion_tokens': 300
            }
        },
        'docTypeValidation': {
            'valid': False,
            'reason': "Expected title 'Invoice' not found in document",
            'title_found': False
        },
        'validationResult': {
            'validation_status': 'VALID',
            'validation_error': None
        }
    }


def test_persistence_success_updates_all_fields(mock_env, mock_dynamodb_service, success_event):
    """Test that success path updates all metadata fields in DynamoDB."""
    from src.lambdas.persistence_task.handler import lambda_handler

    response = lambda_handler(success_event, {})

    # Verify DynamoDB update was called
    assert mock_dynamodb_service.update_job.called
    update_call = mock_dynamodb_service.update_job.call_args

    # Check job_id
    assert update_call[0][0] == 'test-job-123'

    # Check updates dict contains all required fields
    updates = update_call[0][1]
    assert updates['status'] == 'COMPLETED'
    assert updates['confidence'] == Decimal('97.5')
    assert updates['result_url'] == 's3://test-bucket/results/test-job-123/extracted-data.json'
    assert updates['ocr_processing_time_seconds'] == Decimal('2.5')
    assert updates['llm_processing_time_seconds'] == Decimal('5.3')
    assert 'updated_at' in updates

    # Check token usage
    assert 'llm_token_usage' in updates
    token_usage = updates['llm_token_usage']
    assert token_usage['prompt_tokens'] == 150
    assert token_usage['completion_tokens'] == 20

    # Check response
    assert response['jobId'] == 'test-job-123'
    assert response['status'] == 'COMPLETED'


def test_persistence_success_formats_s3_url(mock_env, mock_dynamodb_service, success_event):
    """Test that result S3 URL is formatted correctly."""
    from src.lambdas.persistence_task.handler import lambda_handler

    lambda_handler(success_event, {})

    update_call = mock_dynamodb_service.update_job.call_args
    updates = update_call[0][1]

    # Spec: Format as s3://{bucket}/{key}
    assert updates['result_url'] == 's3://test-bucket/results/test-job-123/extracted-data.json'


def test_persistence_failure_updates_status_and_error(mock_env, mock_dynamodb_service, failure_event):
    """Test that failure path sets status=FAILED and stores error message."""
    from src.lambdas.persistence_task.handler import lambda_handler

    response = lambda_handler(failure_event, {})

    # Verify DynamoDB update was called
    assert mock_dynamodb_service.update_job.called
    update_call = mock_dynamodb_service.update_job.call_args

    # Check job_id
    assert update_call[0][0] == 'test-job-456'

    # Check updates dict
    updates = update_call[0][1]
    assert updates['status'] == 'FAILED'
    assert 'error_message' in updates
    assert 'States.TaskFailed' in updates['error_message']
    assert 'Textract error' in updates['error_message']
    assert 'updated_at' in updates

    # Check response
    assert response['jobId'] == 'test-job-456'
    assert response['status'] == 'FAILED'


def test_persistence_failure_path_detected_by_workflow_status(mock_env, mock_dynamodb_service):
    """Test that workflowStatus='FAILED' triggers failure path."""
    from src.lambdas.persistence_task.handler import lambda_handler

    event = {
        'jobId': 'test-job-789',
        'workflowStatus': 'FAILED',
        'error': {
            'Error': 'CustomError',
            'Cause': 'Something went wrong'
        }
    }

    response = lambda_handler(event, {})

    # Should update with FAILED status
    update_call = mock_dynamodb_service.update_job.call_args
    updates = update_call[0][1]
    assert updates['status'] == 'FAILED'


def test_persistence_success_includes_timestamp(mock_env, mock_dynamodb_service, success_event):
    """Test that updatedAt timestamp is set."""
    from src.lambdas.persistence_task.handler import lambda_handler

    lambda_handler(success_event, {})

    update_call = mock_dynamodb_service.update_job.call_args
    updates = update_call[0][1]

    # Check timestamp exists and is ISO 8601 format
    assert 'updated_at' in updates
    assert 'T' in updates['updated_at']  # ISO 8601 has 'T' separator
    assert 'Z' in updates['updated_at']  # UTC timezone


def test_persistence_failure_includes_timestamp(mock_env, mock_dynamodb_service, failure_event):
    """Test that failure path also sets updatedAt timestamp."""
    from src.lambdas.persistence_task.handler import lambda_handler

    lambda_handler(failure_event, {})

    update_call = mock_dynamodb_service.update_job.call_args
    updates = update_call[0][1]

    assert 'updated_at' in updates


def test_persistence_token_usage_structure(mock_env, mock_dynamodb_service, success_event):
    """Test that token usage is persisted with correct structure."""
    from src.lambdas.persistence_task.handler import lambda_handler

    lambda_handler(success_event, {})

    update_call = mock_dynamodb_service.update_job.call_args
    updates = update_call[0][1]

    # Spec: Token usage should be LLMTokenUsage model
    token_usage = updates['llm_token_usage']
    assert isinstance(token_usage, dict)
    assert 'prompt_tokens' in token_usage
    assert 'completion_tokens' in token_usage
    assert token_usage['prompt_tokens'] == 150
    assert token_usage['completion_tokens'] == 20


def test_persistence_error_handling_dynamodb_failure(mock_env, mock_dynamodb_service, success_event):
    """Test that DynamoDB errors are raised for Step Functions retry."""
    from src.lambdas.persistence_task.handler import lambda_handler
    from botocore.exceptions import ClientError

    # Simulate DynamoDB error
    mock_dynamodb_service.update_job.side_effect = ClientError(
        {'Error': {'Code': 'InternalError', 'Message': 'Database error'}},
        'UpdateItem'
    )

    # Should raise exception so Step Functions can retry (for success path)
    with pytest.raises(Exception):
        lambda_handler(success_event, {})


def test_handle_failure_returns_error_message_field(mock_env, mock_dynamodb_service, failure_event):
    """Test that handle_failure returns errorMessage field for Step Functions.

    CRITICAL: This field is required by Step Functions DeliverFailureWebhook state.
    Step Functions accesses it via JSONPath: $.persistenceResult.errorMessage

    This test validates the bug fix for PR #22.
    """
    from src.lambdas.persistence_task.handler import lambda_handler

    response = lambda_handler(failure_event, {})

    # Verify errorMessage field exists
    assert 'errorMessage' in response, (
        "handle_failure() MUST return 'errorMessage' field for Step Functions webhook delivery"
    )

    # Verify errorMessage content
    error_message = response['errorMessage']
    assert isinstance(error_message, str)
    assert 'States.TaskFailed' in error_message
    assert 'Textract error' in error_message

    # Verify format is "ErrorType: Cause"
    assert ': ' in error_message
    error_type, cause = error_message.split(': ', 1)
    assert error_type == 'States.TaskFailed'
    assert cause == 'Lambda function failed: Textract error'


def test_handle_failure_error_message_format(mock_env, mock_dynamodb_service):
    """Test that errorMessage follows consistent format: 'ErrorType: Cause'."""
    from src.lambdas.persistence_task.handler import lambda_handler

    event = {
        'jobId': 'test-job-999',
        'workflowStatus': 'FAILED',
        'error': {
            'Error': 'LLMProcessingError',
            'Cause': 'Gemini API timeout'
        }
    }

    response = lambda_handler(event, {})

    # Verify format
    error_message = response['errorMessage']
    assert error_message == 'LLMProcessingError: Gemini API timeout'


def test_handle_failure_with_missing_error_details(mock_env, mock_dynamodb_service):
    """Test that handle_failure gracefully handles missing error details."""
    from src.lambdas.persistence_task.handler import lambda_handler

    event = {
        'jobId': 'test-job-empty-error',
        'workflowStatus': 'FAILED',
        'error': {}  # Empty error object
    }

    response = lambda_handler(event, {})

    # Should use defaults
    assert 'errorMessage' in response
    assert response['errorMessage'] == 'Unknown: No details'


def test_handle_success_stores_validation_result(mock_env, mock_dynamodb_service):
    """Test persistence stores validation_result in DynamoDB."""
    from src.lambdas.persistence_task.handler import lambda_handler

    event = {
        'jobId': 'test-job-123',
        'ocrResult': {
            'job_id': 'test-job-123',
            'confidence': 98.5,
            's3_raw_result_key': 'ocr-results/test-job-123/textract-raw.json',
            'ocr_processing_time_seconds': 90.0,
            'page_count': 1
        },
        'llmResult': {
            'job_id': 'test-job-123',
            's3_result_key': 'results/test-job-123/data.json',
            's3_session_key': 'sessions/test-job-123/conversation.json',
            'llm_processing_time_seconds': 220.0,
            'token_usage': {
                'prompt_tokens': 1000,
                'completion_tokens': 500
            }
        },
        'validationResult': {
            'validation_status': 'VALID',
            'validation_error': None
        }
    }

    response = lambda_handler(event, {})

    # Verify DynamoDB update was called
    assert mock_dynamodb_service.update_job.called
    update_call = mock_dynamodb_service.update_job.call_args

    # Verify validation_result was included in the update
    updates = update_call[0][1]
    assert 'validation_result' in updates
    assert updates['validation_result']['validation_status'] == 'VALID'
    assert updates['validation_result']['validation_error'] is None

    # Check response still returns successfully
    assert response['jobId'] == 'test-job-123'
    assert response['status'] == 'COMPLETED'


def test_handle_success_stores_low_confidence(mock_env, mock_dynamodb_service):
    """Test persistence stores LOW_CONFIDENCE validation status."""
    from src.lambdas.persistence_task.handler import lambda_handler

    event = {
        'jobId': 'test-job-456',
        'ocrResult': {
            'job_id': 'test-job-456',
            'confidence': 95.0,
            's3_raw_result_key': 'ocr-results/test-job-456/textract-raw.json',
            'ocr_processing_time_seconds': 85.0,
            'page_count': 1
        },
        'llmResult': {
            'job_id': 'test-job-456',
            's3_result_key': 'results/test-job-456/data.json',
            's3_session_key': 'sessions/test-job-456/conversation.json',
            'llm_processing_time_seconds': 250.0,
            'token_usage': {
                'prompt_tokens': 1200,
                'completion_tokens': 600
            }
        },
        'validationResult': {
            'validation_status': 'LOW_CONFIDENCE',
            'validation_error': 'Multiple validation failures after 2 retries'
        }
    }

    response = lambda_handler(event, {})

    # Verify DynamoDB update was called
    assert mock_dynamodb_service.update_job.called
    update_call = mock_dynamodb_service.update_job.call_args

    # Verify LOW_CONFIDENCE validation_result was stored correctly
    updates = update_call[0][1]
    assert 'validation_result' in updates
    assert updates['validation_result']['validation_status'] == 'LOW_CONFIDENCE'
    assert updates['validation_result']['validation_error'] == 'Multiple validation failures after 2 retries'

    # Check response still returns successfully (even with LOW_CONFIDENCE)
    assert response['jobId'] == 'test-job-456'
    assert response['status'] == 'COMPLETED'


# ============================================================================
# Document Type Validation Tests (Consolidated)
# ============================================================================


def test_persistence_stores_doc_type_validation_with_all_fields(
    mock_env, mock_dynamodb_service, doc_type_validation_event
):
    """Test docTypeValidation is stored in snake_case with all fields preserved.

    Business Rule: When docTypeValidation is present in event, persist all fields
    to DynamoDB in snake_case format (camelCase in event -> snake_case in DB).
    Job completes successfully (COMPLETED) even when doc type validation fails.

    This tests the core behavior: doc type mismatch results in COMPLETED status with metadata.
    """
    from src.lambdas.persistence_task.handler import lambda_handler

    response = lambda_handler(doc_type_validation_event, {})

    update_call = mock_dynamodb_service.update_job.call_args
    updates = update_call[0][1]

    # Verify field naming convention (camelCase -> snake_case)
    assert 'doc_type_validation' in updates, "Missing doc_type_validation in DynamoDB update"

    # Verify all fields preserved correctly
    doc_type = updates['doc_type_validation']
    expected_reason = doc_type_validation_event['docTypeValidation']['reason']
    assert doc_type['valid'] is False
    assert doc_type['title_found'] is False
    assert doc_type['reason'] == expected_reason

    # Verify job completes despite invalid doc type
    assert updates['status'] == 'COMPLETED'

    # Verify response includes field for Step Functions
    assert 'docTypeValidation' in response


def test_persistence_stores_both_validation_types_independently(
    mock_env, mock_dynamodb_service, doc_type_validation_event
):
    """Test doc_type_validation and validation_result are stored independently.

    Business Rule: Document type validation (title check) and schema validation
    (LLM extraction quality) are independent validations. Both must be persisted
    to provide complete validation context for consumers.

    Key Scenario: Doc type fails (wrong title) BUT schema validation passes
    (data extracted correctly with good confidence).
    """
    from src.lambdas.persistence_task.handler import lambda_handler

    lambda_handler(doc_type_validation_event, {})

    updates = mock_dynamodb_service.update_job.call_args[0][1]

    # Verify both validation types present
    assert 'doc_type_validation' in updates
    assert 'validation_result' in updates

    # Verify doc type failed
    assert updates['doc_type_validation']['valid'] is False

    # Verify schema validation passed (independent result)
    assert updates['validation_result']['validation_status'] == 'VALID'


def test_persistence_handles_optional_doc_type_validation(
    mock_env, mock_dynamodb_service
):
    """Test handler gracefully handles missing or null docTypeValidation.

    Business Rule: docTypeValidation is optional. When absent (schemas without
    title field) or explicitly null, handler should continue without error.

    Edge cases covered:
    - docTypeValidation field missing entirely
    - docTypeValidation explicitly set to None
    """
    from src.lambdas.persistence_task.handler import lambda_handler

    # Test case 1: Missing field
    event_without = {
        'jobId': 'test-no-doc-type',
        'ocrResult': {
            'job_id': 'test-no-doc-type',
            'confidence': 95.0,
            's3_raw_result_key': 'ocr-results/test/raw.json',
            'ocr_processing_time_seconds': 50.0,
            'page_count': 1
        },
        'llmResult': {
            'job_id': 'test-no-doc-type',
            's3_result_key': 'results/test/data.json',
            's3_session_key': 'sessions/test/conversation.json',
            'llm_processing_time_seconds': 110.0,
            'token_usage': {'prompt_tokens': 600, 'completion_tokens': 200}
        },
        'validationResult': {
            'validation_status': 'VALID',
            'validation_error': None
        }
    }

    response = lambda_handler(event_without, {})
    assert response['status'] == 'COMPLETED'

    # Test case 2: Explicit null
    event_with_null = event_without.copy()
    event_with_null['docTypeValidation'] = None

    response = lambda_handler(event_with_null, {})
    assert response['status'] == 'COMPLETED'


