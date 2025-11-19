"""Unit tests for file_type_detection_task Lambda handler.

These tests define the contract for the file type detection Lambda that:
- Downloads file from S3
- Detects and validates file type (PDF/XLS/XLSX)
- Updates DynamoDB with inputType and status
- Returns inputType for SFN routing
"""

from unittest.mock import Mock, patch

import pytest
from botocore.exceptions import ClientError

from src.shared.models.enums import DocumentInputType, JobStatus
from src.lambdas.file_type_detection_task.handler import lambda_handler


@pytest.fixture
def sample_event():
    """Sample Step Functions event."""
    return {
        "jobId": "test-job-123",
        "fileUrl": "s3://test-bucket/documents/sample.pdf"
    }


@pytest.fixture(autouse=True)
def mock_env(monkeypatch):
    """Set up environment variables for all tests."""
    monkeypatch.setenv("JOBS_TABLE_NAME", "JobsTable")


class TestFileTypeDetectionHandler:
    """Unit tests for file_type_detection_task handler logic."""

    def test_handler_receives_job_id_and_file_url_from_event(self, sample_event):
        assert 'jobId' in sample_event
        assert 'fileUrl' in sample_event

    def test_handler_calls_urlparse_s3_url_parse(self, sample_event):
        """Handler must parse S3 URL to extract bucket and key."""
        with patch('src.lambdas.file_type_detection_task.handler.urlparse') as mock_urlparse, \
             patch('src.lambdas.file_type_detection_task.handler.boto3.client') as mock_boto, \
             patch('src.lambdas.file_type_detection_task.handler.detect_file_type') as mock_detect, \
             patch('src.lambdas.file_type_detection_task.handler.DynamoDBService'):
            
            mock_parsed = Mock()
            mock_parsed.netloc = 'test-bucket'
            mock_parsed.path = '/documents/sample.pdf'
            mock_urlparse.return_value = mock_parsed
            
            mock_s3 = Mock()
            mock_s3.get_object.return_value = {'Body': Mock(read=Mock(return_value=b'%PDF-'))}
            mock_boto.return_value = mock_s3
            mock_detect.return_value = DocumentInputType.PDF
            
            lambda_handler(sample_event, {})
            
            mock_urlparse.assert_called_once_with(sample_event['fileUrl'])

    def test_handler_calls_get_object_from_s3_client(self, sample_event):
        """Handler must download complete file from S3."""
        with patch('src.lambdas.file_type_detection_task.handler.boto3.client') as mock_boto, \
             patch('src.lambdas.file_type_detection_task.handler.detect_file_type') as mock_detect, \
             patch('src.lambdas.file_type_detection_task.handler.DynamoDBService'):
            
            mock_s3 = Mock()
            mock_s3.get_object.return_value = {'Body': Mock(read=Mock(return_value=b'file-content'))}
            mock_boto.return_value = mock_s3
            mock_detect.return_value = DocumentInputType.PDF
            
            lambda_handler(sample_event, {})
            
            mock_s3.get_object.assert_called_once_with(
                Bucket='test-bucket',
                Key='documents/sample.pdf'
            )

    def test_handler_calls_detect_file_type_with_filename_and_bytes(self, sample_event):
        """Handler must call detect_file_type with filename and file bytes."""
        file_bytes = b'%PDF-1.4\ntest-content'
        
        with patch('src.lambdas.file_type_detection_task.handler.boto3.client') as mock_boto, \
             patch('src.lambdas.file_type_detection_task.handler.detect_file_type') as mock_detect, \
             patch('src.lambdas.file_type_detection_task.handler.DynamoDBService'):
            
            mock_s3 = Mock()
            mock_s3.get_object.return_value = {'Body': Mock(read=Mock(return_value=file_bytes))}
            mock_boto.return_value = mock_s3
            mock_detect.return_value = DocumentInputType.PDF
            
            lambda_handler(sample_event, {})
            
            mock_detect.assert_called_once_with('sample.pdf', file_bytes)

    def test_dybamo_db_service_is_initialized_with_table_name_from_environment_variable(self, sample_event):
        """Handler must initialize DynamoDBService with table name from environment variable."""
        with patch('src.lambdas.file_type_detection_task.handler.boto3.client') as mock_boto, \
             patch('src.lambdas.file_type_detection_task.handler.detect_file_type') as mock_detect, \
             patch('src.lambdas.file_type_detection_task.handler.DynamoDBService') as mock_ddb_class:
            
            mock_s3 = Mock()
            mock_s3.get_object.return_value = {'Body': Mock(read=Mock(return_value=b'%PDF-'))}
            mock_boto.return_value = mock_s3
            mock_detect.return_value = DocumentInputType.PDF
            
            mock_ddb = Mock()
            mock_ddb_class.return_value = mock_ddb
            
            lambda_handler(sample_event, {})
            mock_ddb_class.assert_called_once_with(table_name='JobsTable')

    def test_handler_updates_dynamodb_with_input_type_and_status(self, sample_event):
        """Handler must update DynamoDB with inputType and status=RUNNING."""
        with patch('src.lambdas.file_type_detection_task.handler.boto3.client') as mock_boto, \
             patch('src.lambdas.file_type_detection_task.handler.detect_file_type') as mock_detect, \
             patch('src.lambdas.file_type_detection_task.handler.DynamoDBService') as mock_ddb_class:
            
            mock_s3 = Mock()
            mock_s3.get_object.return_value = {'Body': Mock(read=Mock(return_value=b'%PDF-'))}
            mock_boto.return_value = mock_s3
            mock_detect.return_value = DocumentInputType.PDF
            
            mock_ddb = Mock()
            mock_ddb_class.return_value = mock_ddb
            
            lambda_handler(sample_event, {})
            
            mock_ddb.update_job.assert_called_once_with(
                'test-job-123',
                {
                    'input_type': DocumentInputType.PDF,
                    'status': JobStatus.RUNNING
                }
            )

    def test_handler_returns_input_type_for_sfn(self, sample_event):
        """Handler must return inputType in string format for SFN."""
        with patch('src.lambdas.file_type_detection_task.handler.boto3.client') as mock_boto, \
             patch('src.lambdas.file_type_detection_task.handler.detect_file_type') as mock_detect, \
             patch('src.lambdas.file_type_detection_task.handler.DynamoDBService'):
            
            mock_s3 = Mock()
            mock_s3.get_object.return_value = {'Body': Mock(read=Mock(return_value=b'%PDF-'))}
            mock_boto.return_value = mock_s3
            mock_detect.return_value = DocumentInputType.PDF
            
            result = lambda_handler(sample_event, {})
            
            assert result == {"inputType": "PDF"}

    def test_handler_raises_exception_if_detect_file_type_fails(self, sample_event):
        """Handler must propagate ValueError from detect_file_type for SFN Catch."""
        with patch('src.lambdas.file_type_detection_task.handler.boto3.client') as mock_boto, \
             patch('src.lambdas.file_type_detection_task.handler.detect_file_type') as mock_detect, \
             patch('src.lambdas.file_type_detection_task.handler.DynamoDBService'):
            
            mock_s3 = Mock()
            mock_s3.get_object.return_value = {'Body': Mock(read=Mock(return_value=b'invalid'))}
            mock_boto.return_value = mock_s3
            mock_detect.side_effect = ValueError("MIME type validation failed")
            
            with pytest.raises(ValueError, match="MIME type validation failed"):
                lambda_handler(sample_event, {})

    def test_handler_raises_exception_if_s3_download_fails(self, sample_event):
        """Handler must propagate ClientError from S3 for SFN Catch."""
        with patch('src.lambdas.file_type_detection_task.handler.boto3.client') as mock_boto, \
             patch('src.lambdas.file_type_detection_task.handler.DynamoDBService'):
            
            mock_s3 = Mock()
            mock_s3.get_object.side_effect = ClientError(
                {'Error': {'Code': 'NoSuchKey', 'Message': 'Key not found'}},
                'GetObject'
            )
            mock_boto.return_value = mock_s3
            
            with pytest.raises(ClientError):
                lambda_handler(sample_event, {})
