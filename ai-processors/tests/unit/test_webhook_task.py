"""Unit tests for Webhook Task Lambda."""

import pytest
from unittest.mock import Mock, patch, MagicMock
from requests.exceptions import Timeout, RequestException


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
    """Sample Step Functions event for COMPLETED job."""
    return {
        'jobId': 'test-job-123',
        'callbackUrl': 'https://api.example.com/webhook',
        'status': 'COMPLETED',
        'resultUrl': 's3://bucket/results/test-job-123.json',
        'confidence': 95.5,
        'ocrProcessingTimeSeconds': 2.5,
        'llmProcessingTimeSeconds': 5.3,
        'llmTokenUsage': {
            'promptTokens': 150,
            'completionTokens': 20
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


def test_webhook_completed_payload_structure(mock_env, mock_requests, mock_dynamodb_client, completed_event):
    """Test that webhook payload for COMPLETED status includes all required fields."""
    from src.lambdas.webhook_task.handler import lambda_handler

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
    assert payload['resultUrl'] == 's3://bucket/results/test-job-123.json'
    assert payload['confidence'] == 95.5
    assert payload['ocrProcessingTimeSeconds'] == 2.5
    assert payload['llmProcessingTimeSeconds'] == 5.3
    assert payload['llmTokenUsage']['promptTokens'] == 150
    assert payload['llmTokenUsage']['completionTokens'] == 20


def test_webhook_failed_payload_structure(mock_env, mock_requests, mock_dynamodb_client, failed_event):
    """Test that webhook payload for FAILED status includes error message."""
    from src.lambdas.webhook_task.handler import lambda_handler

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
    from src.lambdas.webhook_task.handler import lambda_handler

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
    from src.lambdas.webhook_task.handler import lambda_handler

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
    from src.lambdas.webhook_task.handler import lambda_handler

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
    from src.lambdas.webhook_task.handler import lambda_handler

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
    from src.lambdas.webhook_task.handler import lambda_handler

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
    from src.lambdas.webhook_task.handler import lambda_handler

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
    from src.lambdas.webhook_task.handler import lambda_handler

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
    from src.lambdas.webhook_task.handler import lambda_handler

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
    from src.lambdas.webhook_task.handler import lambda_handler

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
    from src.lambdas.webhook_task.handler import lambda_handler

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
    from src.lambdas.webhook_task.handler import lambda_handler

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
    from src.lambdas.webhook_task.handler import lambda_handler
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
    from src.lambdas.webhook_task.handler import lambda_handler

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
    from src.lambdas.webhook_task.handler import lambda_handler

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
        'resultUrl': 's3://bucket/result.json',
        'confidence': 95.0,
        'ocrProcessingTimeSeconds': 2.0,
        'llmProcessingTimeSeconds': 5.0,
        'llmTokenUsage': {'promptTokens': 100, 'completionTokens': 50}
    }

    payload = build_webhook_payload(event)

    assert payload['jobId'] == 'test-123'
    assert payload['status'] == 'COMPLETED'
    assert 'timestamp' in payload
    assert payload['resultUrl'] == 's3://bucket/result.json'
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
    from src.lambdas.webhook_task.handler import lambda_handler

    event = {
        "jobId": "test123",
        "callbackUrl": "https://example.com/webhook",
        "status": "COMPLETED",
        "resultUrl": "s3://bucket/results/test123/data.json",
        "confidence": 98.5,
        "ocrProcessingTimeSeconds": 90.0,
        "llmProcessingTimeSeconds": 220.0,
        "llmTokenUsage": {
            "prompt_tokens": 1000,
            "completion_tokens": 500
        },
        "validationResult": {
            "validation_status": "VALID",
            "validation_error": None
        }
    }

    mock_response = Mock()
    mock_response.status_code = 200
    mock_requests.post.return_value = mock_response

    result = lambda_handler(event, None)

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
    from src.lambdas.webhook_task.handler import lambda_handler

    event = {
        "jobId": "test456",
        "callbackUrl": "https://example.com/webhook",
        "status": "COMPLETED",
        "resultUrl": "s3://bucket/results/test456/data.json",
        "confidence": 72.0,
        "ocrProcessingTimeSeconds": 85.0,
        "llmProcessingTimeSeconds": 195.0,
        "llmTokenUsage": {
            "prompt_tokens": 1200,
            "completion_tokens": 400
        },
        "validationResult": {
            "validation_status": "LOW_CONFIDENCE",
            "validation_error": "Schema validation failed: multiple errors"
        }
    }

    mock_response = Mock()
    mock_response.status_code = 200
    mock_requests.post.return_value = mock_response

    result = lambda_handler(event, None)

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
    assert payload['resultUrl'] == 's3://bucket/results/test456/data.json'
    assert payload['confidence'] == 72.0


def test_build_webhook_payload_rejected(mock_env):
    """Test webhook payload builder for REJECTED status."""
    from src.lambdas.webhook_task.handler import build_webhook_payload

    event = {
        'jobId': 'test-789',
        'status': 'REJECTED',
        'rejectionReason': 'Document type: schema.title not provided'
    }

    payload = build_webhook_payload(event)

    assert payload['jobId'] == 'test-789'
    assert payload['status'] == 'REJECTED'
    assert 'timestamp' in payload
    assert payload['rejectionReason'] == 'Document type: schema.title not provided'
    # Should NOT include success or failure fields
    assert 'resultUrl' not in payload
    assert 'confidence' not in payload
    assert 'errorMessage' not in payload
