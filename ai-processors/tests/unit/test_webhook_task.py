"""Unit tests for Webhook Task Lambda."""

import pytest
from unittest.mock import Mock, patch
from requests.exceptions import Timeout, RequestException

from src.lambdas.webhook_task.handler import (
    lambda_handler,
    handle_http_response,
    handle_request_exception,
    build_webhook_payload,
    deliver_webhook,
    should_retry,
    attempt_webhook_delivery,
)


@pytest.fixture
def mock_env(monkeypatch):
    """Set up environment variables for tests."""
    monkeypatch.setenv("JOBS_TABLE_NAME", "test-jobs-table")
    monkeypatch.setenv("AWS_REGION", "us-east-1")
    monkeypatch.setenv("AWS_ENDPOINT_URL", "http://localhost:4566")


@pytest.fixture
def mock_dynamodb_client():
    """Mock DynamoDB client."""
    with patch('src.lambdas.webhook_task.handler.dynamodb_client') as mock_client:
        yield mock_client


@pytest.fixture
def mock_requests():
    """Mock requests library."""
    with patch('src.lambdas.webhook_task.handler.requests') as mock_req:
        yield mock_req


@pytest.fixture
def completed_event():
    """Sample Step Functions event for COMPLETED job (PDF with OCR)."""
    return {
        'jobId': 'test-job-123',
        'callbackUrl': 'https://api.example.com/webhook',
        'status': 'COMPLETED',
        'fileTypeDetection': {
            'inputType': 'PDF'
        },
        'ocrResult': {
            'confidence': 95.5,
            'ocr_processing_time_seconds': 2.5
        },
        'llmResult': {
            's3_result_key': 'results/test-job-123.json',
            'llm_processing_time_seconds': 5.3,
            'token_usage': {
                'prompt_tokens': 150,
                'completion_tokens': 20
            },
            'validation_result': {
                'validation_status': 'VALID',
                'validation_error': None
            }
        }
    }


@pytest.fixture
def failed_event():
    """Sample Step Functions event for FAILED job."""
    return {
        'jobId': 'test-job-456',
        'callbackUrl': 'https://api.example.com/webhook',
        'status': 'FAILED',
        'errorMessage': 'OCR processing failed: Textract error'
    }


@pytest.fixture
def completed_event_with_failed_doc_type_but_valid_schema():
    """Sample Step Functions event for COMPLETED job with failed doc type but valid schema.

    Business scenario: Pipeline completed OCR/LLM processing successfully, document type
    validation failed (wrong document title), but schema extraction was valid. Both
    validation results are independent and reported separately to the webhook consumer.
    """
    return {
        'jobId': 'test-job-doc-type',
        'callbackUrl': 'https://api.example.com/webhook',
        'status': 'COMPLETED',
        'fileTypeDetection': {
            'inputType': 'PDF'
        },
        'ocrResult': {
            'confidence': 92.0,
            'ocr_processing_time_seconds': 2.8
        },
        'llmResult': {
            's3_result_key': 'results/test-job-doc-type.json',
            'llm_processing_time_seconds': 5.1,
            'token_usage': {
                'prompt_tokens': 160,
                'completion_tokens': 25
            },
            'validation_result': {
                'validation_status': 'VALID',
                'validation_error': None
            }
        },
        'docTypeValidation': {
            'valid': False,
            'reason': "Expected title 'Invoice' not found in document",
            'title_found': False
        }
    }


def test_webhook_completed_payload_structure(mock_env, mock_requests, mock_dynamodb_client, completed_event):
    """Test that webhook payload for COMPLETED status includes all required fields."""
    

    # Setup successful HTTP response
    mock_response = Mock()
    mock_response.status_code = 200
    mock_requests.post.return_value = mock_response

    lambda_handler(completed_event, {})

    # Verify POST was called
    assert mock_requests.post.called
    call_args = mock_requests.post.call_args

    # Check URL
    assert call_args[0][0] == 'https://api.example.com/webhook'

    # Check payload structure
    payload = call_args[1]['json']
    assert payload['jobId'] == 'test-job-123'
    assert payload['status'] == 'COMPLETED'
    assert 'timestamp' in payload
    assert payload['resultUrl'] == 's3://test-bucket/results/test-job-123.json'
    assert payload['inputType'] == 'PDF'
    assert payload['confidence'] == 95.5
    assert payload['ocrProcessingTimeSeconds'] == 2.5
    assert payload['llmProcessingTimeSeconds'] == 5.3
    assert payload['llmTokenUsage']['prompt_tokens'] == 150
    assert payload['llmTokenUsage']['completion_tokens'] == 20
    assert payload['validationResult']['validation_status'] == 'VALID'


def test_webhook_failed_payload_structure(mock_env, mock_requests, mock_dynamodb_client, failed_event):
    """Test that webhook payload for FAILED status includes error message."""
    

    # Setup successful HTTP response
    mock_response = Mock()
    mock_response.status_code = 200
    mock_requests.post.return_value = mock_response

    lambda_handler(failed_event, {})

    # Verify POST was called
    assert mock_requests.post.called
    call_args = mock_requests.post.call_args

    # Check payload structure
    payload = call_args[1]['json']
    assert payload['jobId'] == 'test-job-456'
    assert payload['status'] == 'FAILED'
    assert 'timestamp' in payload
    assert payload['errorMessage'] == 'OCR processing failed: Textract error'
    # FAILED status should NOT include success fields
    assert 'resultUrl' not in payload
    assert 'confidence' not in payload


def test_webhook_delivery_http_headers(mock_env, mock_requests, mock_dynamodb_client, completed_event):
    """Test that webhook POST includes correct headers."""
    

    # Setup successful HTTP response
    mock_response = Mock()
    mock_response.status_code = 200
    mock_requests.post.return_value = mock_response

    lambda_handler(completed_event, {})

    # Check headers
    call_args = mock_requests.post.call_args
    headers = call_args[1]['headers']
    assert headers['Content-Type'] == 'application/json'
    assert headers['User-Agent'] == 'OCR-LLM-Pipeline-Webhook/1.0'


def test_webhook_delivery_timeout_setting(mock_env, mock_requests, mock_dynamodb_client, completed_event):
    """Test that webhook POST uses 30 second timeout."""
    

    # Setup successful HTTP response
    mock_response = Mock()
    mock_response.status_code = 200
    mock_requests.post.return_value = mock_response

    lambda_handler(completed_event, {})

    # Check timeout
    call_args = mock_requests.post.call_args
    assert call_args[1]['timeout'] == 30


def test_webhook_delivery_success_2xx(mock_env, mock_requests, mock_dynamodb_client, completed_event):
    """Test that any 2xx status code is treated as success."""
    

    # Test various 2xx codes
    for status_code in [200, 201, 202, 204]:
        mock_response = Mock()
        mock_response.status_code = status_code
        mock_requests.post.return_value = mock_response
        mock_dynamodb_client.reset_mock()

        response = lambda_handler(completed_event, {})

        # Should return success
        assert response['webhookDelivered'] is True
        assert 'webhookError' not in response

        # Should update DynamoDB with success
        assert mock_dynamodb_client.update_item.called
        update_call = mock_dynamodb_client.update_item.call_args
        expr_values = update_call[1]['ExpressionAttributeValues']
        assert expr_values[':delivered']['BOOL'] is True
        assert ':timestamp' in expr_values  # Should include delivery timestamp


def test_webhook_delivery_updates_dynamodb_on_success(mock_env, mock_requests, mock_dynamodb_client, completed_event):
    """Test that successful delivery updates DynamoDB with webhookDelivered=true and timestamp."""
    

    # Setup successful HTTP response
    mock_response = Mock()
    mock_response.status_code = 200
    mock_requests.post.return_value = mock_response

    lambda_handler(completed_event, {})

    # Verify DynamoDB update
    assert mock_dynamodb_client.update_item.called
    update_call = mock_dynamodb_client.update_item.call_args

    # Check table name and key
    assert update_call[1]['TableName'] == 'test-jobs-table'
    assert update_call[1]['Key'] == {'jobId': {'S': 'test-job-123'}}

    # Check update expression
    update_expr = update_call[1]['UpdateExpression']
    assert 'webhookDelivered' in update_expr
    assert 'webhookDeliveredAt' in update_expr

    # Check attribute values
    expr_values = update_call[1]['ExpressionAttributeValues']
    assert expr_values[':delivered']['BOOL'] is True
    assert 'S' in expr_values[':timestamp']  # Timestamp should be string


def test_webhook_delivery_updates_dynamodb_on_failure(mock_env, mock_requests, mock_dynamodb_client, completed_event):
    """Test that failed delivery updates DynamoDB with webhookDelivered=false."""
    

    # Setup failed HTTP response (timeout)
    mock_requests.post.side_effect = Timeout("Request timeout")

    response = lambda_handler(completed_event, {})

    # Should return failure
    assert response['webhookDelivered'] is False
    assert 'webhookError' in response

    # Verify DynamoDB update
    assert mock_dynamodb_client.update_item.called
    update_call = mock_dynamodb_client.update_item.call_args

    # Check attribute values
    expr_values = update_call[1]['ExpressionAttributeValues']
    assert expr_values[':delivered']['BOOL'] is False
    # Should NOT include webhookDeliveredAt timestamp on failure
    assert ':timestamp' not in str(update_call[1]['UpdateExpression']).replace('updatedAt', '')


def test_webhook_retry_on_5xx_error(mock_env, mock_requests, mock_dynamodb_client, completed_event):
    """Test that webhook retries 3 times on 5xx errors."""
    

    # Setup 500 error
    mock_response = Mock()
    mock_response.status_code = 500
    mock_response.text = "Internal Server Error"
    mock_requests.post.return_value = mock_response

    with patch('src.lambdas.webhook_task.handler.time.sleep'):  # Skip sleep delays
        response = lambda_handler(completed_event, {})

    # Should retry 3 times (MAX_RETRIES)
    assert mock_requests.post.call_count == 3

    # Should return failure
    assert response['webhookDelivered'] is False
    assert 'HTTP 500' in response['webhookError']


def test_webhook_no_retry_on_4xx_error(mock_env, mock_requests, mock_dynamodb_client, completed_event):
    """Test that webhook does NOT retry on 4xx client errors."""
    

    # Setup 404 error
    mock_response = Mock()
    mock_response.status_code = 404
    mock_response.text = "Not Found"
    mock_requests.post.return_value = mock_response

    response = lambda_handler(completed_event, {})

    # Should NOT retry on 4xx
    assert mock_requests.post.call_count == 1

    # Should return failure immediately
    assert response['webhookDelivered'] is False
    assert 'HTTP 404' in response['webhookError']


def test_webhook_retry_on_timeout(mock_env, mock_requests, mock_dynamodb_client, completed_event):
    """Test that webhook retries on timeout exceptions."""
    

    # Setup timeout
    mock_requests.post.side_effect = Timeout("Request timeout")

    with patch('src.lambdas.webhook_task.handler.time.sleep'):  # Skip sleep delays
        response = lambda_handler(completed_event, {})

    # Should retry 3 times
    assert mock_requests.post.call_count == 3

    # Should return failure
    assert response['webhookDelivered'] is False
    assert 'timeout' in response['webhookError'].lower()


def test_webhook_retry_on_request_exception(mock_env, mock_requests, mock_dynamodb_client, completed_event):
    """Test that webhook retries on generic RequestException."""
    

    # Setup connection error
    mock_requests.post.side_effect = RequestException("Connection refused")

    with patch('src.lambdas.webhook_task.handler.time.sleep'):  # Skip sleep delays
        response = lambda_handler(completed_event, {})

    # Should retry 3 times
    assert mock_requests.post.call_count == 3

    # Should return failure
    assert response['webhookDelivered'] is False
    assert 'Request exception' in response['webhookError']


def test_webhook_retry_success_on_second_attempt(mock_env, mock_requests, mock_dynamodb_client, completed_event):
    """Test that webhook succeeds if retry succeeds."""
    

    # First attempt fails, second succeeds
    mock_responses = [
        Mock(status_code=500, text="Server error"),
        Mock(status_code=200)
    ]
    mock_requests.post.side_effect = mock_responses

    with patch('src.lambdas.webhook_task.handler.time.sleep'):  # Skip sleep delays
        response = lambda_handler(completed_event, {})

    # Should retry once and succeed
    assert mock_requests.post.call_count == 2

    # Should return success
    assert response['webhookDelivered'] is True
    assert 'webhookError' not in response


def test_webhook_does_not_raise_exception_on_failure(mock_env, mock_requests, mock_dynamodb_client, completed_event):
    """Test that webhook failures do NOT raise exceptions (Lambda should not fail)."""
    

    # Setup failure
    mock_requests.post.side_effect = Exception("Unexpected error")

    with patch('src.lambdas.webhook_task.handler.time.sleep'):  # Skip sleep delays
        # Should NOT raise exception
        response = lambda_handler(completed_event, {})

    # Should return graceful failure
    assert response['webhookDelivered'] is False
    assert 'webhookError' in response


def test_webhook_dynamodb_error_does_not_fail_lambda(mock_env, mock_requests, mock_dynamodb_client, completed_event):
    """Test that DynamoDB errors do NOT fail the Lambda (webhook delivery is metadata)."""
    
    from botocore.exceptions import ClientError

    # Setup successful webhook but DynamoDB error
    mock_response = Mock()
    mock_response.status_code = 200
    mock_requests.post.return_value = mock_response

    mock_dynamodb_client.update_item.side_effect = ClientError(
        {'Error': {'Code': 'InternalError', 'Message': 'Database error'}},
        'UpdateItem'
    )

    # Should NOT raise exception
    response = lambda_handler(completed_event, {})

    # Should still return success (webhook was delivered)
    assert response['webhookDelivered'] is True


def test_webhook_response_format(mock_env, mock_requests, mock_dynamodb_client, completed_event):
    """Test that Lambda response includes jobId and webhookDelivered."""
    

    # Setup successful response
    mock_response = Mock()
    mock_response.status_code = 200
    mock_requests.post.return_value = mock_response

    response = lambda_handler(completed_event, {})

    # Check response format
    assert 'jobId' in response
    assert 'webhookDelivered' in response
    assert response['jobId'] == 'test-job-123'
    assert isinstance(response['webhookDelivered'], bool)


def test_webhook_error_response_includes_message(mock_env, mock_requests, mock_dynamodb_client, completed_event):
    """Test that failed webhook includes error message in response."""
    

    # Setup failure
    mock_requests.post.side_effect = Timeout("Request timeout")

    with patch('src.lambdas.webhook_task.handler.time.sleep'):
        response = lambda_handler(completed_event, {})

    # Should include webhookError
    assert 'webhookError' in response
    assert isinstance(response['webhookError'], str)
    assert len(response['webhookError']) > 0


def test_build_webhook_payload_completed(mock_env):
    """Test webhook payload builder for COMPLETED status."""
    from src.lambdas.webhook_task.handler import build_webhook_payload

    event = {
        'jobId': 'test-123',
        'status': 'COMPLETED',
        'fileTypeDetection': {
            'inputType': 'PDF'
        },
        'ocrResult': {
            'confidence': 95.0,
            'ocr_processing_time_seconds': 2.0
        },
        'llmResult': {
            's3_result_key': 'result.json',
            'llm_processing_time_seconds': 5.0,
            'token_usage': {'prompt_tokens': 100, 'completion_tokens': 50},
            'validation_result': {'validation_status': 'VALID', 'validation_error': None}
        }
    }

    payload = build_webhook_payload(event)

    assert payload['jobId'] == 'test-123'
    assert payload['status'] == 'COMPLETED'
    assert 'timestamp' in payload
    assert 's3://test-bucket/result.json' in payload['resultUrl']
    assert payload['confidence'] == 95.0


def test_build_webhook_payload_failed(mock_env):
    """Test webhook payload builder for FAILED status."""
    from src.lambdas.webhook_task.handler import build_webhook_payload

    event = {
        'jobId': 'test-456',
        'status': 'FAILED',
        'errorMessage': 'Processing failed'
    }

    payload = build_webhook_payload(event)

    assert payload['jobId'] == 'test-456'
    assert payload['status'] == 'FAILED'
    assert 'timestamp' in payload
    assert payload['errorMessage'] == 'Processing failed'
    # Should NOT include success fields
    assert 'resultUrl' not in payload
    assert 'confidence' not in payload


def test_build_webhook_payload_xls_no_ocr_fields(mock_env):
    """Test webhook payload for XLS inputType excludes OCR fields."""
    event = {
        'jobId': 'test-xls-789',
        'status': 'COMPLETED',
        'fileTypeDetection': {'inputType': 'XLS'},
        'llmResult': {
            's3_result_key': 'results/xls-output.json',
            'llm_processing_time_seconds': 3.5,
            'token_usage': {'prompt_tokens': 200, 'completion_tokens': 80},
            'validation_result': {'validation_status': 'VALID', 'validation_error': None}
        }
    }

    payload = build_webhook_payload(event)

    assert payload['jobId'] == 'test-xls-789'
    assert payload['status'] == 'COMPLETED'
    assert payload['inputType'] == 'XLS'
    assert 'resultUrl' in payload
    assert payload['llmProcessingTimeSeconds'] == 3.5
    # XLS should NOT have OCR fields
    assert 'confidence' not in payload
    assert 'ocrProcessingTimeSeconds' not in payload
    # XLS should NOT have docTypeValidation
    assert 'docTypeValidation' not in payload


def test_deliver_webhook_returns_success_tuple(mock_env, mock_requests):
    """Test that deliver_webhook returns (True, None) on success."""
    from src.lambdas.webhook_task.handler import deliver_webhook

    mock_response = Mock()
    mock_response.status_code = 200
    mock_requests.post.return_value = mock_response

    success, error = deliver_webhook(
        callback_url='https://api.example.com/webhook',
        payload={'test': 'data'},
        job_id='test-123'
    )

    assert success is True
    assert error is None


def test_deliver_webhook_returns_failure_tuple(mock_env, mock_requests):
    """Test that deliver_webhook returns (False, error_msg) on failure."""
    from src.lambdas.webhook_task.handler import deliver_webhook

    mock_requests.post.side_effect = Timeout("Timeout")

    with patch('src.lambdas.webhook_task.handler.time.sleep'):
        success, error = deliver_webhook(
            callback_url='https://api.example.com/webhook',
            payload={'test': 'data'},
            job_id='test-123'
        )

    assert success is False
    assert error is not None
    assert isinstance(error, str)


def test_completed_webhook_includes_validation_result(mock_env, mock_requests, mock_dynamodb_client):
    """Test COMPLETED webhook includes validationResult."""
    

    event = {
        "jobId": "test123",
        "callbackUrl": "https://example.com/webhook",
        "status": "COMPLETED",
        "fileTypeDetection": {
            "inputType": "PDF"
        },
        "ocrResult": {
            "confidence": 98.5,
            "ocr_processing_time_seconds": 90.0
        },
        "llmResult": {
            "s3_result_key": "results/test123/data.json",
            "llm_processing_time_seconds": 220.0,
            "token_usage": {
                "prompt_tokens": 1000,
                "completion_tokens": 500
            },
            "validation_result": {
                "validation_status": "VALID",
                "validation_error": None
            }
        }
    }

    mock_response = Mock()
    mock_response.status_code = 200
    mock_requests.post.return_value = mock_response

    lambda_handler(event, None)

    # Verify webhook POST was called
    mock_requests.post.assert_called_once()
    call_args = mock_requests.post.call_args

    # Verify validationResult is in the payload
    payload = call_args[1]['json']
    assert 'validationResult' in payload
    assert payload['validationResult']['validation_status'] == 'VALID'
    assert payload['validationResult']['validation_error'] is None


def test_completed_webhook_includes_low_confidence(mock_env, mock_requests, mock_dynamodb_client):
    """Test COMPLETED webhook includes LOW_CONFIDENCE status."""
    

    event = {
        "jobId": "test456",
        "callbackUrl": "https://example.com/webhook",
        "status": "COMPLETED",
        "fileTypeDetection": {
            "inputType": "PDF"
        },
        "ocrResult": {
            "confidence": 72.0,
            "ocr_processing_time_seconds": 85.0
        },
        "llmResult": {
            "s3_result_key": "results/test456/data.json",
            "llm_processing_time_seconds": 195.0,
            "token_usage": {
                "prompt_tokens": 1200,
                "completion_tokens": 400
            },
            "validation_result": {
                "validation_status": "LOW_CONFIDENCE",
                "validation_error": "Schema validation failed: multiple errors"
            }
        }
    }

    mock_response = Mock()
    mock_response.status_code = 200
    mock_requests.post.return_value = mock_response

    lambda_handler(event, None)

    # Verify webhook POST was called
    mock_requests.post.assert_called_once()
    call_args = mock_requests.post.call_args

    # Verify validationResult is in the payload with LOW_CONFIDENCE
    payload = call_args[1]['json']
    assert 'validationResult' in payload
    assert payload['validationResult']['validation_status'] == 'LOW_CONFIDENCE'
    assert payload['validationResult']['validation_error'] == 'Schema validation failed: multiple errors'

    # Verify other fields are still present
    assert payload['jobId'] == 'test456'
    assert payload['status'] == 'COMPLETED'
    assert payload['resultUrl'] == 's3://test-bucket/results/test456/data.json'
    assert payload['confidence'] == 72.0


# ============================================================================
# Document Type Validation Tests (Consolidated)
# ============================================================================
# Business Rule: When document type validation fails, the pipeline continues
# processing (OCR/LLM) and marks the job as COMPLETED. The docTypeValidation
# result is included in the webhook payload as a separate field alongside
# validationResult (schema validation). Both validations are independent.
# ============================================================================


def test_webhook_includes_complete_doc_type_validation(
    mock_env, mock_requests, mock_dynamodb_client,
    completed_event_with_failed_doc_type_but_valid_schema
):
    """Test webhook payload includes complete docTypeValidation object.

    Business Rule: docTypeValidation must be included in webhook
    payload alongside validationResult to allow consumers to make decisions
    based on both validation types. Job status is COMPLETED even when doc type fails.

    This tests the core behavior: independent validations, COMPLETED status despite
    doc type mismatch.
    """
    

    mock_response = Mock()
    mock_response.status_code = 200
    mock_requests.post.return_value = mock_response

    lambda_handler(completed_event_with_failed_doc_type_but_valid_schema, None)

    payload = mock_requests.post.call_args[1]['json']

    # Verify both validation types in payload (independent reporting)
    assert 'docTypeValidation' in payload
    assert 'validationResult' in payload

    # Verify docTypeValidation structure matches event
    expected_doc_type = completed_event_with_failed_doc_type_but_valid_schema['docTypeValidation']
    assert payload['docTypeValidation'] == expected_doc_type

    # Verify job status is COMPLETED despite invalid doc type
    assert payload['status'] == 'COMPLETED'


# ============================================================================
# handle_http_response Tests
# ============================================================================


def test_handle_http_response_2xx_returns_success():
    """Test that 2xx status codes return success tuple."""
    for status_code in [200, 201, 202, 204]:
        mock_response = Mock()
        mock_response.status_code = status_code

        success, error_msg, should_retry = handle_http_response(
            mock_response, 'job-123', 'https://example.com', 1
        )

        assert success is True
        assert error_msg is None
        assert should_retry is False


def test_handle_http_response_4xx_returns_failure_no_retry():
    """Test that 4xx status codes return failure with no retry."""
    for status_code in [400, 401, 403, 404, 422]:
        mock_response = Mock()
        mock_response.status_code = status_code
        mock_response.text = "Client error"

        success, error_msg, should_retry = handle_http_response(
            mock_response, 'job-123', 'https://example.com', 1
        )

        assert success is False
        assert f"HTTP {status_code}" in error_msg
        assert should_retry is False


def test_handle_http_response_5xx_returns_failure_with_retry():
    """Test that 5xx status codes return failure with retry."""
    for status_code in [500, 502, 503, 504]:
        mock_response = Mock()
        mock_response.status_code = status_code
        mock_response.text = "Server error"

        success, error_msg, should_retry = handle_http_response(
            mock_response, 'job-123', 'https://example.com', 1
        )

        assert success is False
        assert f"HTTP {status_code}" in error_msg
        assert should_retry is True


def test_handle_http_response_truncates_long_response_text():
    """Test that response text is truncated to 200 chars in error message."""
    mock_response = Mock()
    mock_response.status_code = 500
    mock_response.text = "x" * 500

    _, error_msg, _ = handle_http_response(
        mock_response, 'job-123', 'https://example.com', 1
    )

    assert len(error_msg) <= 210  # "HTTP 500: " + 200 chars


def test_handle_http_response_calls_should_retry_with_status_code():
    """Test that handle_http_response calls should_retry with correct status code."""
    with patch('src.lambdas.webhook_task.handler.should_retry') as mock_should_retry:
        mock_should_retry.return_value = True

        mock_response = Mock()
        mock_response.status_code = 503
        mock_response.text = "Service Unavailable"

        _, _, retry = handle_http_response(
            mock_response, 'job-123', 'https://example.com', 1
        )

        mock_should_retry.assert_called_once_with(503)
        assert retry is True


def test_handle_http_response_uses_should_retry_return_value():
    """Test that handle_http_response returns the value from should_retry."""
    with patch('src.lambdas.webhook_task.handler.should_retry') as mock_should_retry:
        mock_should_retry.return_value = False

        mock_response = Mock()
        mock_response.status_code = 503
        mock_response.text = "Service Unavailable"

        _, _, retry = handle_http_response(
            mock_response, 'job-123', 'https://example.com', 1
        )

        assert retry is False


# ============================================================================
# should_retry Tests
# ============================================================================


def test_should_retry_returns_true_for_5xx():
    """Test that 5xx status codes return True (should retry)."""
    for status_code in [500, 501, 502, 503, 504]:
        assert should_retry(status_code) is True


def test_should_retry_returns_false_for_4xx():
    """Test that 4xx status codes return False (no retry)."""
    for status_code in [400, 401, 403, 404, 422, 429]:
        assert should_retry(status_code) is False


def test_should_retry_returns_false_for_2xx():
    """Test that 2xx status codes return False (no retry needed)."""
    for status_code in [200, 201, 204]:
        assert should_retry(status_code) is False


# ============================================================================
# deliver_webhook Tests (Unit)
# ============================================================================


def test_deliver_webhook_calls_attempt_webhook_delivery_with_correct_args():
    """Test that deliver_webhook calls attempt_webhook_delivery with correct arguments."""
    with patch(
        'src.lambdas.webhook_task.handler.attempt_webhook_delivery'
    ) as mock_attempt:
        mock_attempt.return_value = (True, None, False)

        deliver_webhook(
            callback_url='https://example.com/webhook',
            payload={'jobId': 'test-123'},
            job_id='test-123'
        )

        mock_attempt.assert_called_once()
        call_args = mock_attempt.call_args
        # Positional args: callback_url, payload, headers, job_id, attempt
        assert call_args[0][0] == 'https://example.com/webhook'
        assert call_args[0][1] == {'jobId': 'test-123'}
        assert call_args[0][2] == {
            'Content-Type': 'application/json',
            'User-Agent': 'OCR-LLM-Pipeline-Webhook/1.0'
        }
        assert call_args[0][3] == 'test-123'
        assert call_args[0][4] == 1


def test_deliver_webhook_retries_max_retries_times_on_failure():
    """Test that deliver_webhook retries MAX_RETRIES times when should_retry is True."""
    with patch(
        'src.lambdas.webhook_task.handler.attempt_webhook_delivery'
    ) as mock_attempt, \
         patch('src.lambdas.webhook_task.handler.MAX_RETRIES', 3), \
         patch('src.lambdas.webhook_task.handler.time.sleep'):

        mock_attempt.return_value = (False, "Server error", True)

        success, error = deliver_webhook(
            callback_url='https://example.com/webhook',
            payload={'jobId': 'test-123'},
            job_id='test-123'
        )

        assert mock_attempt.call_count == 3
        # Verify attempt number increments on each call
        assert mock_attempt.call_args_list[0][0][4] == 1
        assert mock_attempt.call_args_list[1][0][4] == 2
        assert mock_attempt.call_args_list[2][0][4] == 3
        assert success is False
        assert error == "Server error"


def test_deliver_webhook_stops_retry_when_should_retry_is_false():
    """Test that deliver_webhook stops retrying when should_retry is False."""
    with patch(
        'src.lambdas.webhook_task.handler.attempt_webhook_delivery'
    ) as mock_attempt:

        mock_attempt.return_value = (False, "Client error", False)

        success, error = deliver_webhook(
            callback_url='https://example.com/webhook',
            payload={'jobId': 'test-123'},
            job_id='test-123'
        )

        assert mock_attempt.call_count == 1
        assert success is False
        assert error == "Client error"


def test_deliver_webhook_returns_success_on_first_attempt():
    """Test that deliver_webhook returns success immediately when first attempt succeeds."""
    with patch(
        'src.lambdas.webhook_task.handler.attempt_webhook_delivery'
    ) as mock_attempt:

        mock_attempt.return_value = (True, None, False)

        success, error = deliver_webhook(
            callback_url='https://example.com/webhook',
            payload={'jobId': 'test-123'},
            job_id='test-123'
        )

        assert mock_attempt.call_count == 1
        assert success is True
        assert error is None


def test_deliver_webhook_returns_success_on_retry():
    """Test that deliver_webhook returns success when retry succeeds."""
    with patch(
        'src.lambdas.webhook_task.handler.attempt_webhook_delivery'
    ) as mock_attempt, \
         patch('src.lambdas.webhook_task.handler.time.sleep'):

        mock_attempt.side_effect = [
            (False, "Server error", True),
            (True, None, False),
        ]

        success, error = deliver_webhook(
            callback_url='https://example.com/webhook',
            payload={'jobId': 'test-123'},
            job_id='test-123'
        )

        assert mock_attempt.call_count == 2
        assert success is True
        assert error is None


def test_deliver_webhook_sleeps_between_retries():
    """Test that deliver_webhook sleeps between retry attempts."""
    with patch(
        'src.lambdas.webhook_task.handler.attempt_webhook_delivery'
    ) as mock_attempt, \
         patch('src.lambdas.webhook_task.handler.time.sleep') as mock_sleep, \
         patch('src.lambdas.webhook_task.handler.MAX_RETRIES', 3), \
         patch('src.lambdas.webhook_task.handler.RETRY_DELAY_SECONDS', 5):

        mock_attempt.return_value = (False, "Server error", True)

        deliver_webhook(
            callback_url='https://example.com/webhook',
            payload={'jobId': 'test-123'},
            job_id='test-123'
        )

        assert mock_sleep.call_count == 2  # MAX_RETRIES - 1
        mock_sleep.assert_called_with(5)


# ============================================================================
# attempt_webhook_delivery Tests (Unit)
# ============================================================================


def test_attempt_webhook_delivery_calls_requests_post_with_correct_args():
    """Test that attempt_webhook_delivery calls requests.post with correct arguments."""
    with patch('src.lambdas.webhook_task.handler.requests.post') as mock_post, \
         patch('src.lambdas.webhook_task.handler.handle_http_response') as mock_handle:

        mock_response = Mock()
        mock_post.return_value = mock_response
        mock_handle.return_value = (True, None, False)

        attempt_webhook_delivery(
            callback_url='https://example.com/webhook',
            payload={'jobId': 'test-123'},
            headers={'Content-Type': 'application/json'},
            job_id='test-123',
            attempt=1
        )

        mock_post.assert_called_once_with(
            'https://example.com/webhook',
            json={'jobId': 'test-123'},
            headers={'Content-Type': 'application/json'},
            timeout=30
        )


def test_attempt_webhook_delivery_calls_handle_http_response_with_correct_args():
    """Test that attempt_webhook_delivery calls handle_http_response with correct arguments."""
    with patch('src.lambdas.webhook_task.handler.requests.post') as mock_post, \
         patch('src.lambdas.webhook_task.handler.handle_http_response') as mock_handle:

        mock_response = Mock()
        mock_post.return_value = mock_response
        mock_handle.return_value = (True, None, False)

        attempt_webhook_delivery(
            callback_url='https://example.com/webhook',
            payload={'jobId': 'test-123'},
            headers={'Content-Type': 'application/json'},
            job_id='test-123',
            attempt=2
        )

        mock_handle.assert_called_once_with(
            mock_response,
            'test-123',
            'https://example.com/webhook',
            2
        )


def test_attempt_webhook_delivery_returns_handle_http_response_result():
    """Test that attempt_webhook_delivery returns the result from handle_http_response."""
    with patch('src.lambdas.webhook_task.handler.requests.post') as mock_post, \
         patch('src.lambdas.webhook_task.handler.handle_http_response') as mock_handle:

        mock_post.return_value = Mock()
        mock_handle.return_value = (False, "HTTP 500: Server error", True)

        result = attempt_webhook_delivery(
            callback_url='https://example.com/webhook',
            payload={'jobId': 'test-123'},
            headers={'Content-Type': 'application/json'},
            job_id='test-123',
            attempt=1
        )

        assert result == (False, "HTTP 500: Server error", True)


def test_attempt_webhook_delivery_calls_handle_request_exception_on_timeout():
    """Test that attempt_webhook_delivery calls handle_request_exception on Timeout."""
    with patch('src.lambdas.webhook_task.handler.requests.post') as mock_post, \
         patch(
             'src.lambdas.webhook_task.handler.handle_request_exception'
         ) as mock_handle_exc:

        timeout_exception = Timeout("Request timeout")
        mock_post.side_effect = timeout_exception
        mock_handle_exc.return_value = (False, "Request timeout", True)

        attempt_webhook_delivery(
            callback_url='https://example.com/webhook',
            payload={'jobId': 'test-123'},
            headers={'Content-Type': 'application/json'},
            job_id='test-123',
            attempt=1
        )

        mock_handle_exc.assert_called_once_with(
            timeout_exception,
            'test-123',
            'https://example.com/webhook',
            1
        )


def test_attempt_webhook_delivery_calls_handle_request_exception_on_request_exception():
    """Test that attempt_webhook_delivery calls handle_request_exception on RequestException."""
    with patch('src.lambdas.webhook_task.handler.requests.post') as mock_post, \
         patch(
             'src.lambdas.webhook_task.handler.handle_request_exception'
         ) as mock_handle_exc:

        request_exception = RequestException("Connection refused")
        mock_post.side_effect = request_exception
        mock_handle_exc.return_value = (False, "Connection refused", True)

        attempt_webhook_delivery(
            callback_url='https://example.com/webhook',
            payload={'jobId': 'test-123'},
            headers={'Content-Type': 'application/json'},
            job_id='test-123',
            attempt=3
        )

        mock_handle_exc.assert_called_once_with(
            request_exception,
            'test-123',
            'https://example.com/webhook',
            3
        )


def test_attempt_webhook_delivery_calls_handle_request_exception_on_generic_exception():
    """Test that attempt_webhook_delivery calls handle_request_exception on generic Exception."""
    with patch('src.lambdas.webhook_task.handler.requests.post') as mock_post, \
         patch(
             'src.lambdas.webhook_task.handler.handle_request_exception'
         ) as mock_handle_exc:

        generic_exception = Exception("Unexpected error")
        mock_post.side_effect = generic_exception
        mock_handle_exc.return_value = (False, "Unexpected error", True)

        attempt_webhook_delivery(
            callback_url='https://example.com/webhook',
            payload={'jobId': 'test-123'},
            headers={'Content-Type': 'application/json'},
            job_id='test-123',
            attempt=1
        )

        mock_handle_exc.assert_called_once_with(
            generic_exception,
            'test-123',
            'https://example.com/webhook',
            1
        )


# ============================================================================
# handle_request_exception Tests (Unit)
# ============================================================================


def test_handle_request_exception_timeout_returns_correct_tuple():
    """Test that Timeout exception returns correct error message and should_retry=True."""
    exception = Timeout("Connection timed out")

    success, error_msg, retry = handle_request_exception(
        exception, 'job-123', 'https://example.com', 1
    )

    assert success is False
    assert "Request timeout after 30s" in error_msg
    assert retry is True


def test_handle_request_exception_request_exception_returns_correct_tuple():
    """Test that RequestException returns correct error message and should_retry=True."""
    exception = RequestException("Connection refused")

    success, error_msg, retry = handle_request_exception(
        exception, 'job-123', 'https://example.com', 1
    )

    assert success is False
    assert "Request exception: Connection refused" in error_msg
    assert retry is True


def test_handle_request_exception_generic_exception_returns_correct_tuple():
    """Test that generic Exception returns correct error message and should_retry=True."""
    exception = Exception("Something unexpected happened")

    success, error_msg, retry = handle_request_exception(
        exception, 'job-123', 'https://example.com', 1
    )

    assert success is False
    assert "Unexpected error: Something unexpected happened" in error_msg
    assert retry is True


def test_handle_request_exception_always_returns_should_retry_true():
    """Test that all exception types return should_retry=True."""
    exceptions = [
        Timeout("timeout"),
        RequestException("request error"),
        ValueError("value error"),
        RuntimeError("runtime error"),
    ]

    for exc in exceptions:
        _, _, retry = handle_request_exception(
            exc, 'job-123', 'https://example.com', 1
        )
        assert retry is True, f"Expected should_retry=True for {type(exc).__name__}"
