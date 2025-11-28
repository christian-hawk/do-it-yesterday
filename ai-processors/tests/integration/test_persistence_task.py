"""Integration tests for Persistence Task Lambda.

Tests persistence behavior with real DynamoDB (LocalStack).
"""

import os
import uuid
import boto3
import pytest
from decimal import Decimal

BUCKET_NAME = os.getenv("BUCKET_NAME")
TABLE_NAME = os.getenv("JOBS_TABLE_NAME")
LOCALSTACK_ENDPOINT = os.getenv("AWS_ENDPOINT_URL")


@pytest.fixture
def dynamodb_table():
    """DynamoDB JobsTable resource pointing to LocalStack."""
    dynamodb = boto3.resource('dynamodb', endpoint_url=LOCALSTACK_ENDPOINT)
    return dynamodb.Table(TABLE_NAME)


@pytest.fixture
def test_job_id():
    """Generate unique test job ID."""
    return f"test-persist-{uuid.uuid4().hex[:8]}"


@pytest.fixture
def setup_job(dynamodb_table, test_job_id):
    """Create initial job record in DynamoDB."""
    dynamodb_table.put_item(Item={
        'jobId': test_job_id,
        'status': 'RUNNING',
        'fileUrl': f's3://{BUCKET_NAME}/test-docs/test.pdf',
        'callbackUrl': 'https://example.com/webhook',
        'schemaChecksum': 'sha256:test',
        'createdAt': '2025-01-01T00:00:00Z',
        'updatedAt': '2025-01-01T00:00:00Z'
    })
    yield
    # Cleanup
    try:
        dynamodb_table.delete_item(Key={'jobId': test_job_id})
    except:
        pass


@pytest.mark.integration
def test_persistence_always_stores_input_type(dynamodb_table, test_job_id, setup_job):
    """Test input_type is always persisted."""
    from src.lambdas.persistence_task.handler import lambda_handler

    event = {
        'jobId': test_job_id,
        'fileTypeDetection': {
            'inputType': 'PDF'
        },
        'ocrResult': {
            'job_id': test_job_id,
            'confidence': 98.5,
            's3_raw_result_key': 'ocr-results/test/raw.json',
            'ocr_processing_time_seconds': 45.0
        },
        'llmResult': {
            'job_id': test_job_id,
            's3_result_key': 'results/test/data.json',
            's3_conversation_key': 'conversations/test/conversation.json',
            'llm_processing_time_seconds': 120.0,
            'token_usage': {
                'prompt_tokens': 800,
                'completion_tokens': 300
            }
        },
        'validationResult': {
            'validation_status': 'VALID',
            'validation_error': None
        }
    }

    lambda_handler(event, {})

    item = dynamodb_table.get_item(Key={'jobId': test_job_id})['Item']
    assert item['inputType'] == 'PDF'


@pytest.mark.integration
def test_persistence_without_ocr_result_does_not_persist_confidence(dynamodb_table, test_job_id, setup_job):
    """Test when no ocrResult, confidence is not persisted."""
    from src.lambdas.persistence_task.handler import lambda_handler

    event = {
        'jobId': test_job_id,
        'fileTypeDetection': {
            'inputType': 'XLS'
        },
        'llmResult': {
            'job_id': test_job_id,
            's3_result_key': 'results/test/data.json',
            's3_conversation_key': 'conversations/test/conversation.json',
            'llm_processing_time_seconds': 255.0,
            'token_usage': {
                'prompt_tokens': 19940,
                'completion_tokens': 21658
            }
        },
        'validationResult': {
            'validation_status': 'VALID',
            'validation_error': None
        }
    }

    lambda_handler(event, {})

    item = dynamodb_table.get_item(Key={'jobId': test_job_id})['Item']
    assert 'confidence' not in item


@pytest.mark.integration
def test_persistence_with_ocr_result_persists_confidence(dynamodb_table, test_job_id, setup_job):
    """Test when ocrResult exists, confidence is persisted."""
    from src.lambdas.persistence_task.handler import lambda_handler

    event = {
        'jobId': test_job_id,
        'fileTypeDetection': {
            'inputType': 'PDF'
        },
        'ocrResult': {
            'job_id': test_job_id,
            'confidence': 97.8,
            's3_raw_result_key': 'ocr-results/test/raw.json',
            'ocr_processing_time_seconds': 12.5
        },
        'llmResult': {
            'job_id': test_job_id,
            's3_result_key': 'results/test/data.json',
            's3_conversation_key': 'conversations/test/conversation.json',
            'llm_processing_time_seconds': 2.8,
            'token_usage': {
                'prompt_tokens': 647,
                'completion_tokens': 35
            }
        },
        'validationResult': {
            'validation_status': 'VALID',
            'validation_error': None
        }
    }

    lambda_handler(event, {})

    item = dynamodb_table.get_item(Key={'jobId': test_job_id})['Item']
    assert item['confidence'] == Decimal('97.8')
