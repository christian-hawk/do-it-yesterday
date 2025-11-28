"""Unit tests for shared services."""

import pytest
from unittest.mock import Mock, patch

from botocore.exceptions import ClientError

from src.shared.models import JobRecord, JobStatus, LLMTokenUsage
from src.shared.models.enums import DocumentInputType


def test_s3_service_upload():
    """Test S3 service can upload content."""
    from src.shared.services.s3_service import S3Service

    # Mock boto3 S3 client
    with patch('boto3.client') as mock_boto:
        mock_s3 = Mock()
        mock_boto.return_value = mock_s3

        s3_service = S3Service()
        s3_service.upload("test-bucket", "test-key.json", '{"test": "data"}')

        # Verify put_object was called
        mock_s3.put_object.assert_called_once()
        call_args = mock_s3.put_object.call_args
        assert call_args[1]['Bucket'] == 'test-bucket'
        assert call_args[1]['Key'] == 'test-key.json'


def test_s3_service_download():
    """Test S3 service can download content."""
    from src.shared.services.s3_service import S3Service

    with patch('boto3.client') as mock_boto:
        mock_s3 = Mock()
        mock_body = Mock()
        mock_body.read.return_value = b'{"test": "data"}'
        mock_s3.get_object.return_value = {'Body': mock_body}
        mock_boto.return_value = mock_s3

        s3_service = S3Service()
        content = s3_service.download("test-bucket", "test-key.json")

        assert content == '{"test": "data"}'
        mock_s3.get_object.assert_called_once_with(
            Bucket='test-bucket',
            Key='test-key.json'
        )


def test_s3_service_generate_url():
    """Test S3 service generates correct S3 URLs."""
    from src.shared.services.s3_service import S3Service

    s3_service = S3Service()
    url = s3_service.generate_url("test-bucket", "path/to/file.json")

    assert url == "s3://test-bucket/path/to/file.json"


def test_s3_service_handles_errors():
    """Test S3 service handles boto3 errors properly."""
    from src.shared.services.s3_service import S3Service

    with patch('boto3.client') as mock_boto:
        mock_s3 = Mock()
        mock_s3.get_object.side_effect = ClientError(
            {'Error': {'Code': 'NoSuchKey', 'Message': 'Key not found'}},
            'GetObject'
        )
        mock_boto.return_value = mock_s3

        s3_service = S3Service()

        with pytest.raises(ClientError):
            s3_service.download("test-bucket", "missing-key.json")


def test_dynamodb_service_create_job_record():
    """Test DynamoDB service can create job records."""
    from src.shared.services.dynamodb_service import DynamoDBService

    with patch('boto3.resource') as mock_boto:
        mock_table = Mock()
        mock_dynamodb = Mock()
        mock_dynamodb.Table.return_value = mock_table
        mock_boto.return_value = mock_dynamodb

        ddb_service = DynamoDBService(table_name="TestTable")

        job_record = JobRecord(
            jobId="test123",
            status=JobStatus.PENDING,
            fileUrl="s3://bucket/doc.pdf",
            schemaChecksum="sha256:abc",
            callbackUrl="https://example.com/webhook",
            createdAt="2025-09-30T10:00:00Z",
            updatedAt="2025-09-30T10:00:00Z",
            inputType=DocumentInputType.PDF,
        )

        ddb_service.create_job(job_record)

        # Verify put_item was called
        mock_table.put_item.assert_called_once()


def test_dynamodb_service_get_job_record():
    """Test DynamoDB service can retrieve job records."""
    from src.shared.services.dynamodb_service import DynamoDBService

    with patch('boto3.resource') as mock_boto:
        mock_table = Mock()
        mock_table.get_item.return_value = {
            'Item': {
                'jobId': 'test123',
                'status': 'COMPLETED',
                'fileUrl': 's3://bucket/doc.pdf',
                'schemaChecksum': 'sha256:abc',
                'callbackUrl': 'https://example.com/webhook',
                'inputType': 'PDF',
                'validationResult': {'validation_status': 'VALID', 'validation_error': None},
                'docTypeValidation': {'valid': True, 'title_found': True},
                'webhookDelivered': True,
                'webhookDeliveredAt': '2025-09-30T10:05:30Z',
                'confidence': 95.5,
                'resultUrl': 's3://bucket/results/test123.json',
                'createdAt': '2025-09-30T10:00:00Z',
                'updatedAt': '2025-09-30T10:05:00Z'
            }
        }
        mock_dynamodb = Mock()
        mock_dynamodb.Table.return_value = mock_table
        mock_boto.return_value = mock_dynamodb

        ddb_service = DynamoDBService(table_name="TestTable")
        job = ddb_service.get_job("test123")

        assert job is not None
        assert job.job_id == "test123"
        assert job.status == JobStatus.COMPLETED
        assert job.confidence == 95.5


def test_dynamodb_service_get_nonexistent_job():
    """Test DynamoDB service returns None for nonexistent jobs."""
    from src.shared.services.dynamodb_service import DynamoDBService

    with patch('boto3.resource') as mock_boto:
        mock_table = Mock()
        mock_table.get_item.return_value = {}  # No 'Item' key
        mock_dynamodb = Mock()
        mock_dynamodb.Table.return_value = mock_table
        mock_boto.return_value = mock_dynamodb

        ddb_service = DynamoDBService(table_name="TestTable")
        job = ddb_service.get_job("nonexistent")

        assert job is None


def test_dynamodb_service_update_job():
    """Test DynamoDB service can update job records with partial data."""
    from src.shared.services.dynamodb_service import DynamoDBService

    with patch('boto3.resource') as mock_boto:
        mock_table = Mock()
        mock_dynamodb = Mock()
        mock_dynamodb.Table.return_value = mock_table
        mock_boto.return_value = mock_dynamodb

        ddb_service = DynamoDBService(table_name="TestTable")

        # Update status and confidence
        ddb_service.update_job(
            job_id="test123",
            updates={
                "status": JobStatus.COMPLETED,
                "confidence": 95.5,
                "resultUrl": "s3://bucket/results/test123.json"
            }
        )

        # Verify update_item was called
        mock_table.update_item.assert_called_once()
        call_args = mock_table.update_item.call_args
        assert call_args[1]['Key'] == {'jobId': 'test123'}


def test_dynamodb_service_update_with_token_usage():
    """Test DynamoDB service handles complex nested updates like llmTokenUsage."""
    from src.shared.services.dynamodb_service import DynamoDBService

    with patch('boto3.resource') as mock_boto:
        mock_table = Mock()
        mock_dynamodb = Mock()
        mock_dynamodb.Table.return_value = mock_table
        mock_boto.return_value = mock_dynamodb

        ddb_service = DynamoDBService(table_name="TestTable")

        token_usage = LLMTokenUsage(prompt_tokens=1200, completion_tokens=350)

        ddb_service.update_job(
            job_id="test123",
            updates={
                "status": JobStatus.COMPLETED,
                "llmTokenUsage": token_usage
            }
        )

        mock_table.update_item.assert_called_once()
