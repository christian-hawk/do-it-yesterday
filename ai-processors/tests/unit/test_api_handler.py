"""Unit tests for API Handler Lambda (Ingestion Module)."""

import json
import pytest
from unittest.mock import Mock, patch, MagicMock
from datetime import datetime


@pytest.fixture
def mock_env(monkeypatch):
    """Set up environment variables for tests."""
    monkeypatch.setenv("JOBS_TABLE_NAME", "test-jobs-table")
    monkeypatch.setenv("STATE_MACHINE_ARN", "arn:aws:states:us-east-1:000000000000:stateMachine:test-machine")
    monkeypatch.setenv("AWS_REGION", "us-east-1")
    monkeypatch.setenv("AWS_ENDPOINT_URL", "http://localhost:4566")


@pytest.fixture
def mock_aws_clients():
    """Mock the module-level AWS clients in the handler.

    This patches the actual client objects that were created at module import time,
    not the boto3.client factory function (which would be too late).
    """
    with patch('src.lambdas.api_handler.handler.dynamodb_client') as mock_ddb, \
         patch('src.lambdas.api_handler.handler.stepfunctions_client') as mock_sfn:
        yield {'dynamodb': mock_ddb, 'stepfunctions': mock_sfn}


def test_create_job_success(mock_env, mock_aws_clients):
    """Test POST /jobs creates DynamoDB record and starts Step Functions execution."""
    from src.lambdas.api_handler.handler import lambda_handler

    event = {
        "requestContext": {
            "http": {
                "method": "POST",
                "path": "/jobs"
            }
        },
        "body": json.dumps({
            "fileUrl": "s3://bucket/document.pdf",
            "callbackUrl": "https://example.com/webhook",
            "schema": {"name": {"type": "string"}, "age": {"type": "number"}}
        })
    }

    mock_aws_clients['dynamodb'].put_item.return_value = {}
    mock_aws_clients['stepfunctions'].start_execution.return_value = {
        'executionArn': 'arn:aws:states:us-east-1:000000000000:execution:test:abc123'
    }

    response = lambda_handler(event, {})

    assert response['statusCode'] == 202
    body = json.loads(response['body'])
    assert 'jobId' in body
    assert body['status'] == 'PENDING'

    # Verify DynamoDB put_item was called
    assert mock_aws_clients['dynamodb'].put_item.called
    put_call = mock_aws_clients['dynamodb'].put_item.call_args
    assert put_call[1]['TableName'] == 'test-jobs-table'
    assert 'Item' in put_call[1]
    item = put_call[1]['Item']
    assert item['status']['S'] == 'PENDING'
    assert 'jobId' in item
    assert item['callbackUrl']['S'] == 'https://example.com/webhook'
    assert item['webhookDelivered']['BOOL'] is False

    # Verify Step Functions start_execution was called
    assert mock_aws_clients['stepfunctions'].start_execution.called
    sf_call = mock_aws_clients['stepfunctions'].start_execution.call_args
    assert sf_call[1]['stateMachineArn'] == 'arn:aws:states:us-east-1:000000000000:stateMachine:test-machine'
    execution_input = json.loads(sf_call[1]['input'])
    assert 'jobId' in execution_input
    assert execution_input['fileUrl'] == 's3://bucket/document.pdf'
    assert execution_input['callbackUrl'] == 'https://example.com/webhook'
    assert 'schema' in execution_input


def test_create_job_validation_error(mock_env, mock_aws_clients):
    """Test POST /jobs returns 400 for invalid request body."""
    from src.lambdas.api_handler.handler import lambda_handler

    event = {
        "requestContext": {
            "http": {
                "method": "POST",
                "path": "/jobs"
            }
        },
        "body": json.dumps({
            "fileUrl": "s3://bucket/document.pdf",
            "callbackUrl": "https://example.com/webhook"
            # Missing required "schema" field
        })
    }

    response = lambda_handler(event, {})

    assert response['statusCode'] == 400
    body = json.loads(response['body'])
    assert body['errorCode'] == 'INVALID_REQUEST'
    assert 'message' in body


def test_create_job_missing_callback_url(mock_env, mock_aws_clients):
    """Test POST /jobs returns 400 when callbackUrl is missing."""
    from src.lambdas.api_handler.handler import lambda_handler

    event = {
        "requestContext": {
            "http": {
                "method": "POST",
                "path": "/jobs"
            }
        },
        "body": json.dumps({
            "fileUrl": "s3://bucket/document.pdf",
            "schema": {"name": {"type": "string"}}
            # Missing required "callbackUrl" field
        })
    }

    response = lambda_handler(event, {})

    assert response['statusCode'] == 400
    body = json.loads(response['body'])
    assert body['errorCode'] == 'INVALID_REQUEST'
    assert 'message' in body


def test_create_job_empty_schema(mock_env, mock_aws_clients):
    """Test POST /jobs returns 400 for empty schema."""
    from src.lambdas.api_handler.handler import lambda_handler

    event = {
        "requestContext": {
            "http": {
                "method": "POST",
                "path": "/jobs"
            }
        },
        "body": json.dumps({
            "fileUrl": "s3://bucket/document.pdf",
            "callbackUrl": "https://example.com/webhook",
            "schema": {}  # Empty schema should fail validation
        })
    }

    response = lambda_handler(event, {})

    assert response['statusCode'] == 400
    body = json.loads(response['body'])
    assert body['errorCode'] == 'INVALID_REQUEST'


def test_create_job_invalid_json_schema_draft7(mock_env, mock_aws_clients):
    """Test POST /jobs returns 400 for invalid JSON Schema Draft 7."""
    from src.lambdas.api_handler.handler import lambda_handler

    event = {
        "requestContext": {
            "http": {
                "method": "POST",
                "path": "/jobs"
            }
        },
        "body": json.dumps({
            "fileUrl": "s3://bucket/document.pdf",
            "callbackUrl": "https://example.com/webhook",
            "schema": {
                "type": "invalid_type",  # Invalid JSON Schema type
                "properties": {
                    "name": {"type": "string"}
                }
            }
        })
    }

    response = lambda_handler(event, {})

    assert response['statusCode'] == 400
    body = json.loads(response['body'])
    assert body['errorCode'] == 'INVALID_REQUEST'
    assert 'Invalid JSON Schema' in body['message']


def test_get_job_success(mock_env, mock_aws_clients):
    """Test GET /jobs/{jobId} retrieves correct data."""
    from src.lambdas.api_handler.handler import lambda_handler

    event = {
        "requestContext": {
            "http": {
                "method": "GET",
                "path": "/jobs/abc123"
            }
        },
        "pathParameters": {"jobId": "abc123"}
    }

    mock_aws_clients['dynamodb'].get_item.return_value = {
        'Item': {
            'jobId': {'S': 'abc123'},
            'status': {'S': 'COMPLETED'},
            'fileUrl': {'S': 's3://bucket/doc.pdf'},
            'schemaChecksum': {'S': 'sha256:abcdef'},
            'confidence': {'N': '95.5'},
            'resultUrl': {'S': 's3://bucket/results/abc123.json'},
            'callbackUrl': {'S': 'https://example.com/webhook'},
            'webhookDelivered': {'BOOL': True},
            'webhookDeliveredAt': {'S': '2025-09-30T10:05:30Z'},
            'createdAt': {'S': '2025-09-30T10:00:00Z'},
            'updatedAt': {'S': '2025-09-30T10:05:00Z'}
        }
    }

    response = lambda_handler(event, {})

    assert response['statusCode'] == 200
    body = json.loads(response['body'])
    assert body['jobId'] == 'abc123'
    assert body['status'] == 'COMPLETED'
    assert body['confidence'] == 95.5
    assert body['resultUrl'] == 's3://bucket/results/abc123.json'
    assert body['callbackUrl'] == 'https://example.com/webhook'
    assert body['webhookDelivered'] is True
    assert body['webhookDeliveredAt'] == '2025-09-30T10:05:30Z'


def test_get_job_includes_metrics(mock_env, mock_aws_clients):
    """Test GET /jobs/{jobId} includes processing metrics."""
    from src.lambdas.api_handler.handler import lambda_handler

    event = {
        "requestContext": {
            "http": {
                "method": "GET",
                "path": "/jobs/abc123"
            }
        },
        "pathParameters": {"jobId": "abc123"}
    }

    mock_aws_clients['dynamodb'].get_item.return_value = {
        'Item': {
            'jobId': {'S': 'abc123'},
            'status': {'S': 'COMPLETED'},
            'fileUrl': {'S': 's3://bucket/doc.pdf'},
            'schemaChecksum': {'S': 'sha256:abcdef'},
            'confidence': {'N': '95.5'},
            'resultUrl': {'S': 's3://bucket/results/abc123.json'},
            'callbackUrl': {'S': 'https://example.com/webhook'},
            'webhookDelivered': {'BOOL': False},
            'ocrProcessingTimeSeconds': {'N': '2.5'},
            'llmProcessingTimeSeconds': {'N': '5.3'},
            'llmTokenUsage': {
                'M': {
                    'prompt_tokens': {'N': '150'},
                    'completion_tokens': {'N': '20'}
                }
            },
            'createdAt': {'S': '2025-09-30T10:00:00Z'},
            'updatedAt': {'S': '2025-09-30T10:05:00Z'}
        }
    }

    response = lambda_handler(event, {})

    assert response['statusCode'] == 200
    body = json.loads(response['body'])
    assert body['jobId'] == 'abc123'
    assert body['status'] == 'COMPLETED'
    assert body['confidence'] == 95.5
    assert body['resultUrl'] == 's3://bucket/results/abc123.json'
    assert body['callbackUrl'] == 'https://example.com/webhook'
    assert body['webhookDelivered'] is False

    # Check metrics are included
    assert body['ocrProcessingTimeSeconds'] == 2.5
    assert body['llmProcessingTimeSeconds'] == 5.3
    assert 'llmTokenUsage' in body
    assert body['llmTokenUsage']['prompt_tokens'] == 150
    assert body['llmTokenUsage']['completion_tokens'] == 20


def test_get_job_not_found(mock_env, mock_aws_clients):
    """Test GET /jobs/{jobId} returns 404 for missing job."""
    from src.lambdas.api_handler.handler import lambda_handler

    event = {
        "requestContext": {
            "http": {
                "method": "GET",
                "path": "/jobs/nonexistent"
            }
        },
        "pathParameters": {"jobId": "nonexistent"}
    }

    mock_aws_clients['dynamodb'].get_item.return_value = {}  # No Item

    response = lambda_handler(event, {})

    assert response['statusCode'] == 404
    body = json.loads(response['body'])
    assert body['errorCode'] == 'JOB_NOT_FOUND'
    assert 'message' in body


def test_unsupported_route(mock_env, mock_aws_clients):
    """Test unsupported routes return 404."""
    from src.lambdas.api_handler.handler import lambda_handler

    event = {
        "requestContext": {
            "http": {
                "method": "DELETE",
                "path": "/jobs/abc123"
            }
        }
    }

    response = lambda_handler(event, {})

    assert response['statusCode'] == 404
    body = json.loads(response['body'])
    assert body['errorCode'] == 'NOT_FOUND'


def test_dynamodb_error_handling(mock_env, mock_aws_clients):
    """Test boto3 ClientError returns 500."""
    from src.lambdas.api_handler.handler import lambda_handler
    from botocore.exceptions import ClientError

    event = {
        "requestContext": {
            "http": {
                "method": "POST",
                "path": "/jobs"
            }
        },
        "body": json.dumps({
            "fileUrl": "s3://bucket/document.pdf",
            "callbackUrl": "https://example.com/webhook",
            "schema": {"name": {"type": "string"}}
        })
    }

    # Simulate DynamoDB error
    mock_aws_clients['dynamodb'].put_item.side_effect = ClientError(
        {'Error': {'Code': 'InternalError', 'Message': 'Internal error'}},
        'PutItem'
    )

    response = lambda_handler(event, {})

    assert response['statusCode'] == 500
    body = json.loads(response['body'])
    assert body['errorCode'] == 'INTERNAL_ERROR'
