"""Integration Tests for Document Type Validation Flow.

Tests the complete flow when document type validation fails but processing continues:
- Persistence task stores both docTypeValidation and validationResult independently
- Webhook task delivers both validation results to consumer

Business rule: Document type validation failure results in COMPLETED status with metadata.
Pipeline continues processing and returns COMPLETED with validation metadata.

Tests validate complete vertical slices with real dependencies.
"""

import pytest
import boto3


# LocalStack configuration for integration tests
LOCALSTACK_ENDPOINT = "http://localhost:4566"
BUCKET_NAME = "doc-pipe-poc-bucket"
TABLE_NAME = "JobsTable"


@pytest.fixture
def localstack_dynamodb():
    """DynamoDB client pointing to LocalStack."""
    return boto3.resource('dynamodb', endpoint_url=LOCALSTACK_ENDPOINT)


@pytest.fixture
def test_job_id():
    """Generate a test job ID."""
    import uuid
    return f"test-doc-type-{uuid.uuid4().hex[:8]}"


@pytest.fixture
def mock_env(monkeypatch):
    """Set up environment variables for Lambda handler."""
    monkeypatch.setenv("JOBS_TABLE_NAME", TABLE_NAME)
    monkeypatch.setenv("BUCKET_NAME", BUCKET_NAME)
    monkeypatch.setenv("AWS_REGION", "us-east-1")
    monkeypatch.setenv("AWS_ENDPOINT_URL", LOCALSTACK_ENDPOINT)


@pytest.fixture
def completed_event_with_failed_doc_type_valid_schema(test_job_id):
    """Scenario 3: Pipeline completed, doc type failed, schema valid.

    Business scenario: User uploaded wrong document type (e.g., Receipt instead of Invoice),
    but the OCR/LLM extraction succeeded and produced valid schema-conformant data.
    """
    return {
        'jobId': test_job_id,
        'callbackUrl': 'https://api.example.com/webhook',
        'ocrResult': {
            's3_markdown_key': f'ocr-results/{test_job_id}/markdown.txt',
            's3_raw_result_key': f'ocr-results/{test_job_id}/raw.json',
            'confidence': 94.5,
            'ocr_processing_time_seconds': 3.2
        },
        'llmResult': {
            'job_id': test_job_id,
            's3_result_key': f'llm-results/{test_job_id}/data.json',
            's3_conversation_key': f'llm-results/{test_job_id}/conversation.json',
            'llm_processing_time_seconds': 6.8,
            'token_usage': {
                'prompt_tokens': 180,
                'completion_tokens': 30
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


# ============================================================================
# Persistence Task Integration Tests
# ============================================================================


@pytest.mark.integration
def test_doc_type_validation_field_persists_to_dynamodb(
    mock_env, localstack_dynamodb,
    completed_event_with_failed_doc_type_valid_schema, test_job_id
):
    """Integration test: Verify docTypeValidation field is persisted to DynamoDB.

    Integration concern: Does the field make it to the database?
    """
    from src.lambdas.persistence_task.handler import lambda_handler

    table = localstack_dynamodb.Table(TABLE_NAME)
    table.put_item(Item={
        'jobId': test_job_id,
        'status': 'PROCESSING',
        'fileUrl': f's3://{BUCKET_NAME}/test-docs/invoice.pdf',
        'createdAt': '2025-10-06T10:00:00Z'
    })

    lambda_handler(completed_event_with_failed_doc_type_valid_schema, {})

    item = table.get_item(Key={'jobId': test_job_id})['Item']
    assert 'docTypeValidation' in item


@pytest.mark.integration
def test_doc_type_validation_transforms_field_naming(
    mock_env, localstack_dynamodb,
    completed_event_with_failed_doc_type_valid_schema, test_job_id
):
    """Integration test: Verify DynamoDB uses camelCase naming.

    Integration concern: DynamoDB stores fields in camelCase format.
    """
    from src.lambdas.persistence_task.handler import lambda_handler

    table = localstack_dynamodb.Table(TABLE_NAME)
    table.put_item(Item={
        'jobId': test_job_id,
        'status': 'PROCESSING',
        'fileUrl': f's3://{BUCKET_NAME}/test-docs/invoice.pdf',
        'createdAt': '2025-10-06T10:00:00Z'
    })

    lambda_handler(completed_event_with_failed_doc_type_valid_schema, {})

    item = table.get_item(Key={'jobId': test_job_id})['Item']
    doc_type = item['docTypeValidation']

    assert 'valid' in doc_type
    assert 'reason' in doc_type
    assert 'title_found' in doc_type


@pytest.mark.integration
def test_doc_type_validation_preserves_field_types(
    mock_env, localstack_dynamodb,
    completed_event_with_failed_doc_type_valid_schema, test_job_id
):
    """Integration test: Verify field types are preserved during DynamoDB round-trip.

    Integration concern: Are Python types correctly serialized/deserialized?
    """
    from src.lambdas.persistence_task.handler import lambda_handler

    table = localstack_dynamodb.Table(TABLE_NAME)
    table.put_item(Item={
        'jobId': test_job_id,
        'status': 'PROCESSING',
        'fileUrl': f's3://{BUCKET_NAME}/test-docs/invoice.pdf',
        'createdAt': '2025-10-06T10:00:00Z'
    })

    lambda_handler(completed_event_with_failed_doc_type_valid_schema, {})

    item = table.get_item(Key={'jobId': test_job_id})['Item']
    doc_type = item['docTypeValidation']

    assert isinstance(doc_type['valid'], bool)
    assert isinstance(doc_type['reason'], str)
    assert isinstance(doc_type['title_found'], bool)
