"""Unit tests for API Handler Lambda (Ingestion Module)."""

import json
import pytest
from unittest.mock import patch

from src.lambdas.api_handler.handler import create_job
from src.lambdas.api_handler.prompts import EXTRACTION_SYSTEM_PROMPT_TEMPLATE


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
    assert sf_call[1]['stateMachineArn'] == 'arn:aws:states:us-east-1:000000000000:stateMachine:test-extraction'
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
    assert body['errorCode'] == 'INVALID_SCHEMA'
    assert 'Invalid JSON Schema' in body['message']


def test_get_job_success(mock_env, mock_aws_clients):  # pyright: ignore[reportUnusedParameter]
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
            'ocrProcessingTimeSeconds': {'N': '2.5'},
            'llmProcessingTimeSeconds': {'N': '5.3'},
            'llmTokenUsage': {
                'M': {
                    'prompt_tokens': {'N': '150'},
                    'completion_tokens': {'N': '20'}
                }
            },
            'validationResult': {
                'M': {
                    'validation_status': {'S': 'VALID'}
                }
            },
            'docTypeValidation': {
                'M': {
                    'valid': {'BOOL': True},
                    'title_found': {'BOOL': True}
                }
            },
            'inputType': {'S': 'PDF'},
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
            'validationResult': {
                'M': {
                    'validation_status': {'S': 'VALID'}
                }
            },
            'docTypeValidation': {
                'M': {
                    'valid': {'BOOL': True},
                    'title_found': {'BOOL': True}
                }
            },
            'inputType': {'S': 'PDF'},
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


def test_map_dynamodb_item_with_doc_type_validation(mock_env):
    """Test _map_dynamodb_item maps docTypeValidation field correctly."""
    from src.lambdas.api_handler.handler import _map_dynamodb_to_api_model

    dynamodb_item = {
        'jobId': {'S': 'test123'},
        'status': {'S': 'COMPLETED'},
        'fileUrl': {'S': 's3://bucket/doc.pdf'},
        'schemaChecksum': {'S': 'sha256:abcdef'},
        'callbackUrl': {'S': 'https://example.com/webhook'},
        'confidence': {'N': '99.25'},
        'resultUrl': {'S': 's3://bucket/results/test123.json'},
        'ocrProcessingTimeSeconds': {'N': '2.5'},
        'llmProcessingTimeSeconds': {'N': '5.3'},
        'llmTokenUsage': {
            'M': {
                'prompt_tokens': {'N': '150'},
                'completion_tokens': {'N': '20'}
            }
        },
        'webhookDelivered': {'BOOL': False},
        'validationResult': {
            'M': {
                'validation_status': {'S': 'VALID'}
            }
        },
        'docTypeValidation': {
            'M': {
                'valid': {'BOOL': False},
                'reason': {'S': 'Document type: Expected title \'Invoice\' not found in document'},
                'title_found': {'BOOL': False},
                'page_text_preview': {'S': 'QUALITY RECORD\\n\\nClient Information Record'}
            }
        },
        'inputType': {'S': 'PDF'},
        'createdAt': {'S': '2025-09-30T10:00:00Z'},
        'updatedAt': {'S': '2025-09-30T10:05:00Z'}
    }

    result = _map_dynamodb_to_api_model(dynamodb_item)

    assert result.job_id == 'test123'
    assert result.status == 'COMPLETED'
    assert result.confidence == 99.25
    assert 'docTypeValidation' in result.model_dump(by_alias=True)
    doc_type = result.model_dump(by_alias=True)['docTypeValidation']
    assert doc_type['valid'] is False
    assert doc_type['title_found'] is False
    assert 'Invoice' in doc_type['reason']
    assert 'page_text_preview' in doc_type


# ============================================================================
# Helper Functions Tests
# ============================================================================

def test_extract_dynamodb_string_success():
    """Test _extract_dynamodb_string extracts string correctly."""
    from src.lambdas.api_handler.handler import _extract_dynamodb_string

    result = _extract_dynamodb_string({"S": "test_value"})
    assert result == "test_value"


def test_extract_dynamodb_string_fail_invalid_dict():
    """Test _extract_dynamodb_string raises error for invalid dict."""
    from src.lambdas.api_handler.handler import _extract_dynamodb_string

    with pytest.raises(ValueError, match="Expected a dict with exactly one key/value pair"):
        _extract_dynamodb_string({"S": "value", "N": "123"})

    with pytest.raises(ValueError, match="Expected a dict with exactly one key/value pair"):
        _extract_dynamodb_string({})


def test_extract_dynamodb_string_fail_missing_s_key():
    """Test _extract_dynamodb_string raises error when 'S' key is missing."""
    from src.lambdas.api_handler.handler import _extract_dynamodb_string

    with pytest.raises(ValueError, match="Expected DynamoDB string attribute with 'S' key"):
        _extract_dynamodb_string({"N": "123"})


def test_extract_dynamodb_number_success():
    """Test _extract_dynamodb_number extracts number correctly."""
    from src.lambdas.api_handler.handler import _extract_dynamodb_number

    result = _extract_dynamodb_number({"N": "123.45"})
    assert result == 123.45


def test_extract_dynamodb_number_fail_invalid_dict():
    """Test _extract_dynamodb_number raises error for invalid dict."""
    from src.lambdas.api_handler.handler import _extract_dynamodb_number

    with pytest.raises(ValueError, match="Expected a dict with exactly one key/value pair"):
        _extract_dynamodb_number({"N": "123", "S": "value"})


def test_extract_dynamodb_number_fail_missing_n_key():
    """Test _extract_dynamodb_number raises error when 'N' key is missing."""
    from src.lambdas.api_handler.handler import _extract_dynamodb_number

    with pytest.raises(ValueError, match="Expected DynamoDB number attribute with 'N' key"):
        _extract_dynamodb_number({"S": "value"})


def test_extract_dynamodb_boolean_success():
    """Test _extract_dynamodb_boolean extracts boolean correctly."""
    from src.lambdas.api_handler.handler import _extract_dynamodb_boolean

    result = _extract_dynamodb_boolean({"BOOL": True})
    assert result is True

    result = _extract_dynamodb_boolean({"BOOL": False})
    assert result is False


def test_extract_dynamodb_boolean_fail_invalid_dict():
    """Test _extract_dynamodb_boolean raises error for invalid dict."""
    from src.lambdas.api_handler.handler import _extract_dynamodb_boolean

    with pytest.raises(ValueError, match="Expected a dict with exactly one key/value pair"):
        _extract_dynamodb_boolean({"BOOL": True, "S": "value"})


def test_extract_dynamodb_boolean_fail_missing_bool_key():
    """Test _extract_dynamodb_boolean raises error when 'BOOL' key is missing."""
    from src.lambdas.api_handler.handler import _extract_dynamodb_boolean

    with pytest.raises(ValueError, match="Expected DynamoDB boolean attribute with 'BOOL' key"):
        _extract_dynamodb_boolean({"S": "value"})


def test_extract_dynamodb_map_success():
    """Test _extract_dynamodb_map extracts Map correctly."""
    from src.lambdas.api_handler.handler import _extract_dynamodb_map

    result = _extract_dynamodb_map({"M": {"key": {"S": "value"}}})
    assert result == {"key": {"S": "value"}}


def test_extract_dynamodb_map_fail_missing_m_key():
    """Test _extract_dynamodb_map raises error when 'M' key is missing."""
    from src.lambdas.api_handler.handler import _extract_dynamodb_map

    with pytest.raises(ValueError, match="Expected DynamoDB Map attribute with 'M' key"):
        _extract_dynamodb_map({"S": "value"})


def test_extract_validation_result_from_dynamodb_success():
    """Test _extract_validation_result_from_dynamodb extracts validation result correctly."""
    from src.lambdas.api_handler.handler import _extract_validation_result_from_dynamodb

    validation_item = {
        "M": {
            "validation_status": {"S": "VALID"}
        }
    }

    result = _extract_validation_result_from_dynamodb(validation_item)
    assert result is not None
    assert result["validation_status"] == "VALID"
    assert "validation_error" not in result


def test_extract_validation_result_from_dynamodb_with_low_confidence():
    """Test _extract_validation_result_from_dynamodb with LOW_CONFIDENCE status."""
    from src.lambdas.api_handler.handler import _extract_validation_result_from_dynamodb

    validation_item = {
        "M": {
            "validation_status": {"S": "LOW_CONFIDENCE"},
            "validation_error": {"S": "Missing required field"}
        }
    }

    result = _extract_validation_result_from_dynamodb(validation_item)
    assert result is not None
    assert result["validation_status"] == "LOW_CONFIDENCE"
    assert result["validation_error"] == "Missing required field"


def test_extract_validation_result_from_dynamodb_empty():
    """Test _extract_validation_result_from_dynamodb returns None for empty result."""
    from src.lambdas.api_handler.handler import _extract_validation_result_from_dynamodb

    validation_item = {
        "M": {}
    }

    result = _extract_validation_result_from_dynamodb(validation_item)
    assert result is None


def test_extract_llm_token_usage_from_dynamodb_map_success():
    """Test _extract_llm_token_usage_from_dynamodb_map extracts token usage correctly."""
    from src.lambdas.api_handler.handler import _extract_llm_token_usage_from_dynamodb_map

    token_usage_map = {
        "prompt_tokens": {"N": "150"},
        "completion_tokens": {"N": "20"}
    }

    result = _extract_llm_token_usage_from_dynamodb_map(token_usage_map)
    assert result["prompt_tokens"] == 150
    assert result["completion_tokens"] == 20


def test_extract_doc_type_validation_from_dynamodb_success():
    """Test _extract_doc_type_validation_from_dynamodb extracts doc type validation correctly."""
    from src.lambdas.api_handler.handler import _extract_doc_type_validation_from_dynamodb

    doc_type_item = {
        "M": {
            "valid": {"BOOL": False},
            "title_found": {"BOOL": False},
            "reason": {"S": "Title not found"},
            "page_text_preview": {"S": "Preview text"}
        }
    }

    result = _extract_doc_type_validation_from_dynamodb(doc_type_item)
    assert result["valid"] is False
    assert result["title_found"] is False
    assert result["reason"] == "Title not found"
    assert result["page_text_preview"] == "Preview text"


def test_extract_doc_type_validation_from_dynamodb_without_optional_fields():
    """Test _extract_doc_type_validation_from_dynamodb with only required fields."""
    from src.lambdas.api_handler.handler import _extract_doc_type_validation_from_dynamodb

    doc_type_item = {
        "M": {
            "valid": {"BOOL": True},
            "title_found": {"BOOL": True}
        }
    }

    result = _extract_doc_type_validation_from_dynamodb(doc_type_item)
    assert result["valid"] is True
    assert result["title_found"] is True
    assert "reason" not in result
    assert "page_text_preview" not in result


def test_extract_doc_type_validation_from_dynamodb_with_null_fields():
    """Test _extract_doc_type_validation_from_dynamodb handles NULL optional fields correctly.

    When validation succeeds (valid=true), optional fields like 'reason' may be stored
    as {"NULL": true} in DynamoDB. This test ensures we skip NULL fields instead of
    attempting to extract them as strings, which would cause a 500 error.
    """
    from src.lambdas.api_handler.handler import _extract_doc_type_validation_from_dynamodb

    doc_type_item = {
        "M": {
            "valid": {"BOOL": True},
            "title_found": {"BOOL": True},
            "reason": {"NULL": True},  # NULL value - should be skipped
            "page_text_preview": {"S": "Some preview text"}  # Mixed: NULL and actual string
        }
    }

    result = _extract_doc_type_validation_from_dynamodb(doc_type_item)
    assert result["valid"] is True
    assert result["title_found"] is True
    assert "reason" not in result  # NULL should be skipped, not included
    assert result["page_text_preview"] == "Some preview text"  # Actual string should be included


def test_create_job_includes_system_prompt_template_in_step_input(mock_env, mock_aws_clients):
    """Test create_job includes systemPromptTemplate in Step Functions input."""
    event = {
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

    response = create_job(event)

    assert response['statusCode'] == 202

    # Verify Step Functions was called with the correct systemPromptTemplate
    sf_call = mock_aws_clients['stepfunctions'].start_execution.call_args
    execution_input = json.loads(sf_call[1]['input'])

    assert execution_input['systemPromptTemplate'] == EXTRACTION_SYSTEM_PROMPT_TEMPLATE


# ============================================================================
# HTTPS Callback URL Validation Tests
# ============================================================================

class TestHttpsCallbackValidation:
    """Tests for HTTPS callback URL validation."""

    def test_rejects_http_callback_when_https_required(self, mock_env, mock_aws_clients):
        """HTTP callback rejected when REQUIRE_HTTPS_CALLBACK=true."""
        with patch('src.lambdas.api_handler.handler.REQUIRE_HTTPS_CALLBACK', True):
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
                    "callbackUrl": "http://example.com/webhook",
                    "schema": {"type": "object"}
                })
            }

            response = lambda_handler(event, None)

            assert response["statusCode"] == 400
            body = json.loads(response["body"])
            assert body["errorCode"] == "INVALID_REQUEST"
            assert "HTTPS" in body["message"]

    def test_accepts_http_callback_when_https_not_required(self, mock_env, mock_aws_clients):
        """HTTP callback accepted when REQUIRE_HTTPS_CALLBACK=false."""
        with patch('src.lambdas.api_handler.handler.REQUIRE_HTTPS_CALLBACK', False):
            from src.lambdas.api_handler.handler import lambda_handler

            mock_aws_clients['dynamodb'].put_item.return_value = {}
            mock_aws_clients['stepfunctions'].start_execution.return_value = {
                'executionArn': 'arn:aws:states:us-east-1:000000000000:execution:test:abc123'
            }

            event = {
                "requestContext": {
                    "http": {
                        "method": "POST",
                        "path": "/jobs"
                    }
                },
                "body": json.dumps({
                    "fileUrl": "s3://bucket/document.pdf",
                    "callbackUrl": "http://example.com/webhook",
                    "schema": {"type": "object"}
                })
            }

            response = lambda_handler(event, None)

            assert response["statusCode"] == 202

    def test_always_accepts_https_callback(self, mock_env, mock_aws_clients):
        """HTTPS callback always accepted regardless of setting."""
        with patch('src.lambdas.api_handler.handler.REQUIRE_HTTPS_CALLBACK', True):
            from src.lambdas.api_handler.handler import lambda_handler

            mock_aws_clients['dynamodb'].put_item.return_value = {}
            mock_aws_clients['stepfunctions'].start_execution.return_value = {
                'executionArn': 'arn:aws:states:us-east-1:000000000000:execution:test:abc123'
            }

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
                    "schema": {"type": "object"}
                })
            }

            response = lambda_handler(event, None)

            assert response["statusCode"] == 202

    def test_validate_https_callback_function_raises_for_http(self):
        """Test validate_https_callback raises ValueError for HTTP URLs."""
        with patch('src.lambdas.api_handler.handler.REQUIRE_HTTPS_CALLBACK', True):
            from src.lambdas.api_handler.handler import validate_https_callback

            with pytest.raises(ValueError, match="HTTPS"):
                validate_https_callback("http://example.com/webhook")

    def test_validate_https_callback_function_allows_https(self):
        """Test validate_https_callback allows HTTPS URLs."""
        with patch('src.lambdas.api_handler.handler.REQUIRE_HTTPS_CALLBACK', True):
            from src.lambdas.api_handler.handler import validate_https_callback

            # Should not raise
            validate_https_callback("https://example.com/webhook")

    def test_validate_https_callback_function_allows_http_when_disabled(self):
        """Test validate_https_callback allows HTTP when REQUIRE_HTTPS_CALLBACK=false."""
        with patch('src.lambdas.api_handler.handler.REQUIRE_HTTPS_CALLBACK', False):
            from src.lambdas.api_handler.handler import validate_https_callback

            # Should not raise
            validate_https_callback("http://example.com/webhook")
