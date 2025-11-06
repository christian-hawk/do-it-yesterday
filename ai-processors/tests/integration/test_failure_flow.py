"""Integration Tests for Failure Flow.

Tests the complete failure handling path from persistence task to Step Functions,
validating that error messages are properly propagated for webhook delivery.

Following VSA architecture: tests validate complete vertical slices with real dependencies.
"""

import json
import pytest
import boto3
from decimal import Decimal
from unittest.mock import patch, MagicMock


# LocalStack configuration for integration tests
LOCALSTACK_ENDPOINT = "http://localhost:4566"
BUCKET_NAME = "doc-pipe-poc-bucket"
TABLE_NAME = "JobsTable"


@pytest.fixture
def localstack_dynamodb():
    """DynamoDB client pointing to LocalStack."""
    return boto3.resource('dynamodb', endpoint_url=LOCALSTACK_ENDPOINT)


@pytest.fixture
def localstack_s3():
    """S3 client pointing to LocalStack."""
    return boto3.client('s3', endpoint_url=LOCALSTACK_ENDPOINT)


@pytest.fixture
def test_job_id():
    """Generate a test job ID."""
    import uuid
    return f"test-failure-{uuid.uuid4().hex[:8]}"


@pytest.fixture
def mock_env(monkeypatch):
    """Set up environment variables for Lambda handler."""
    monkeypatch.setenv("JOBS_TABLE_NAME", TABLE_NAME)
    monkeypatch.setenv("BUCKET_NAME", BUCKET_NAME)
    monkeypatch.setenv("AWS_REGION", "us-east-1")
    monkeypatch.setenv("AWS_ENDPOINT_URL", LOCALSTACK_ENDPOINT)


@pytest.fixture
def failure_event_textract_error(test_job_id):
    """Sample Step Functions failure event from Textract OCR error."""
    return {
        'jobId': test_job_id,
        'workflowStatus': 'FAILED',
        'error': {
            'Error': 'States.TaskFailed',
            'Cause': 'Lambda function failed: Textract document analysis error - document format not supported'
        }
    }


@pytest.fixture
def failure_event_llm_error(test_job_id):
    """Sample Step Functions failure event from LLM task error."""
    return {
        'jobId': test_job_id,
        'workflowStatus': 'FAILED',
        'error': {
            'Error': 'LLMProcessingError',
            'Cause': 'Gemini API rate limit exceeded - please retry later'
        }
    }


class TestHandleFailureStepFunctionsContract:
    """Test that handle_failure() returns data matching Step Functions contract.

    PRIORITY 1: These tests validate the critical contract between persistence
    task and Step Functions, ensuring errorMessage is accessible for webhook delivery.
    """

    def test_handle_failure_returns_error_message_for_step_functions(
        self, mock_env, failure_event_textract_error
    ):
        """Validate that handle_failure() returns errorMessage field.

        This is the PRIMARY bug fix test. Step Functions expects:
        $.persistenceResult.errorMessage

        Without this field, the DeliverFailureWebhook state fails with:
        "The JSONPath '$.persistenceResult.errorMessage' specified for the field
        'errorMessage.$' could not be found"
        """
        from src.lambdas.persistence_task.handler import handle_failure

        # Mock DynamoDB service to avoid actual DB writes in this contract test
        with patch('src.lambdas.persistence_task.handler.dynamodb_service') as mock_ddb:
            response = handle_failure(
                failure_event_textract_error,
                failure_event_textract_error['jobId']
            )

        # CRITICAL: Verify errorMessage field exists in response
        assert 'errorMessage' in response, (
            "handle_failure() MUST return 'errorMessage' field for Step Functions"
        )

        # Verify errorMessage contains both error type and cause
        error_message = response['errorMessage']
        assert 'States.TaskFailed' in error_message
        assert 'Textract document analysis error' in error_message

        # Verify other required fields
        assert response['jobId'] == failure_event_textract_error['jobId']
        assert response['status'] == 'FAILED'

    def test_handle_failure_error_message_format(
        self, mock_env, failure_event_llm_error
    ):
        """Verify errorMessage format is consistent: 'ErrorType: Cause'."""
        from src.lambdas.persistence_task.handler import handle_failure

        with patch('src.lambdas.persistence_task.handler.dynamodb_service'):
            response = handle_failure(
                failure_event_llm_error,
                failure_event_llm_error['jobId']
            )

        # Expected format: "LLMProcessingError: Gemini API rate limit exceeded..."
        error_message = response['errorMessage']
        assert ': ' in error_message, "errorMessage should be formatted as 'ErrorType: Cause'"

        error_type, cause = error_message.split(': ', 1)
        assert error_type == 'LLMProcessingError'
        assert 'Gemini API rate limit' in cause

    def test_handle_failure_with_missing_error_details(self, mock_env, test_job_id):
        """Verify graceful handling when error details are missing."""
        from src.lambdas.persistence_task.handler import handle_failure

        # Event with incomplete error object
        event = {
            'jobId': test_job_id,
            'workflowStatus': 'FAILED',
            'error': {}  # Empty error object
        }

        with patch('src.lambdas.persistence_task.handler.dynamodb_service'):
            response = handle_failure(event, test_job_id)

        # Should still return errorMessage with defaults
        assert 'errorMessage' in response
        assert response['errorMessage'] == 'Unknown: No details'

    def test_handle_failure_with_no_error_field(self, mock_env, test_job_id):
        """Verify handling when error field is completely missing."""
        from src.lambdas.persistence_task.handler import handle_failure

        # Event with no error field
        event = {
            'jobId': test_job_id,
            'workflowStatus': 'FAILED'
        }

        with patch('src.lambdas.persistence_task.handler.dynamodb_service'):
            response = handle_failure(event, test_job_id)

        # Should use defaults
        assert 'errorMessage' in response
        assert response['errorMessage'] == 'Unknown: No details'


class TestFailureFlowIntegration:
    """Integration tests for complete failure flow with real LocalStack dependencies.

    These tests validate the full vertical slice: Lambda -> DynamoDB -> Webhook.
    """

    @pytest.mark.integration
    def test_failure_flow_updates_dynamodb_correctly(
        self, mock_env, localstack_dynamodb, failure_event_textract_error, test_job_id
    ):
        """Verify that handle_failure updates DynamoDB with correct error details.

        This test uses real LocalStack DynamoDB to validate the complete flow.
        """
        from src.lambdas.persistence_task.handler import handle_failure

        # Create test job record in DynamoDB first
        table = localstack_dynamodb.Table(TABLE_NAME)
        table.put_item(Item={
            'jobId': test_job_id,
            'status': 'PROCESSING',
            'fileUrl': f's3://{BUCKET_NAME}/test-docs/test.pdf',
            'createdAt': '2025-10-06T10:00:00Z'
        })

        # Execute handle_failure (will write to real LocalStack DynamoDB)
        response = handle_failure(failure_event_textract_error, test_job_id)

        # Verify response contains errorMessage
        assert 'errorMessage' in response
        assert response['status'] == 'FAILED'

        # Verify DynamoDB was updated correctly
        db_response = table.get_item(Key={'jobId': test_job_id})
        assert 'Item' in db_response

        item = db_response['Item']
        assert item['status'] == 'FAILED'
        assert 'errorMessage' in item
        assert 'States.TaskFailed' in item['errorMessage']
        assert 'Textract document analysis error' in item['errorMessage']
        assert 'updatedAt' in item

    @pytest.mark.integration
    def test_failure_response_matches_step_functions_expectations(
        self, mock_env, failure_event_llm_error
    ):
        """Verify response structure matches what Step Functions needs for webhook.

        Step Functions DeliverFailureWebhook state expects:
        - $.persistenceResult.errorMessage
        - $.persistenceResult.jobId
        - $.persistenceResult.status
        """
        from src.lambdas.persistence_task.handler import lambda_handler

        with patch('src.lambdas.persistence_task.handler.dynamodb_service'):
            response = lambda_handler(failure_event_llm_error, {})

        # These fields MUST exist for Step Functions to access via JSONPath
        required_fields = ['errorMessage', 'jobId', 'status']
        for field in required_fields:
            assert field in response, (
                f"Missing required field '{field}' in response. "
                f"Step Functions expects $.persistenceResult.{field}"
            )

        # Verify values
        assert response['jobId'] == failure_event_llm_error['jobId']
        assert response['status'] == 'FAILED'
        assert 'LLMProcessingError' in response['errorMessage']


class TestFailureFlowErrorHandling:
    """Test error handling within the failure flow itself."""

    def test_handle_failure_propagates_dynamodb_errors(
        self, mock_env, failure_event_textract_error
    ):
        """Verify that DynamoDB errors in failure path are propagated.

        Even in failure handling, we want Step Functions to see DB errors
        so it can proceed to terminal Fail state.
        """
        from src.lambdas.persistence_task.handler import handle_failure
        from botocore.exceptions import ClientError

        with patch('src.lambdas.persistence_task.handler.dynamodb_service') as mock_ddb:
            # Simulate DynamoDB failure
            mock_ddb.update_job.side_effect = ClientError(
                {'Error': {'Code': 'InternalError', 'Message': 'DB unavailable'}},
                'UpdateItem'
            )

            # Should raise exception for Step Functions to handle
            with pytest.raises(Exception):
                handle_failure(
                    failure_event_textract_error,
                    failure_event_textract_error['jobId']
                )


class TestFailureFlowDataContract:
    """Test data contracts and field types."""

    def test_error_message_is_string(self, mock_env, failure_event_textract_error):
        """Verify errorMessage is always a string."""
        from src.lambdas.persistence_task.handler import handle_failure

        with patch('src.lambdas.persistence_task.handler.dynamodb_service'):
            response = handle_failure(
                failure_event_textract_error,
                failure_event_textract_error['jobId']
            )

        assert isinstance(response['errorMessage'], str)
        assert len(response['errorMessage']) > 0

    def test_status_is_uppercase_failed(self, mock_env, failure_event_textract_error):
        """Verify status field is exactly 'FAILED' (uppercase)."""
        from src.lambdas.persistence_task.handler import handle_failure

        with patch('src.lambdas.persistence_task.handler.dynamodb_service'):
            response = handle_failure(
                failure_event_textract_error,
                failure_event_textract_error['jobId']
            )

        assert response['status'] == 'FAILED'
        assert response['status'] != 'failed'  # Not lowercase
        assert response['status'] != 'Failed'  # Not mixed case

    def test_job_id_matches_input(self, mock_env, failure_event_llm_error):
        """Verify jobId in response matches input event."""
        from src.lambdas.persistence_task.handler import handle_failure

        with patch('src.lambdas.persistence_task.handler.dynamodb_service'):
            response = handle_failure(
                failure_event_llm_error,
                failure_event_llm_error['jobId']
            )

        assert response['jobId'] == failure_event_llm_error['jobId']
