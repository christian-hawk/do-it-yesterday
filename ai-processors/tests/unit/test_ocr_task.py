"""Unit tests for OCR Task Lambda."""

import json
import pytest
from unittest.mock import Mock, patch, MagicMock
from botocore.exceptions import ClientError


@pytest.fixture
def mock_env(monkeypatch):
    """Set up environment variables for tests."""
    monkeypatch.setenv("JOBS_TABLE_NAME", "test-jobs-table")
    monkeypatch.setenv("BUCKET_NAME", "test-bucket")
    monkeypatch.setenv("AWS_REGION", "us-east-1")
    monkeypatch.setenv("AWS_ENDPOINT_URL", "http://localhost:4566")
    monkeypatch.setenv("IS_LOCAL_DEV", "true")  # Use boto3 path, not Textractor
    monkeypatch.setenv("AWS_BRIDGE_BUCKET", "test-bridge-bucket")
    monkeypatch.setenv("REAL_AWS_ACCESS_KEY_ID", "test-key")
    monkeypatch.setenv("REAL_AWS_SECRET_ACCESS_KEY", "test-secret")


@pytest.fixture
def mock_aws_clients():
    """Mock AWS clients in the handler module."""
    with patch('src.lambdas.ocr_task.handler.boto3') as mock_boto3, \
         patch('src.lambdas.ocr_task.handler.S3Service') as mock_s3_class, \
         patch('src.lambdas.ocr_task.handler.DynamoDBService') as mock_ddb_class, \
         patch('src.lambdas.ocr_task.handler.bridge_document_lifecycle') as mock_bridge:

        # Mock Textract client
        mock_textract_client = Mock()
        mock_s3_bridge_client = Mock()

        # boto3.client() should return different clients based on the service name
        def client_factory(service_name, **kwargs):
            if service_name == 'textract':
                return mock_textract_client
            elif service_name == 's3':
                return mock_s3_bridge_client
            return Mock()

        mock_boto3.client.side_effect = client_factory

        # Mock bridge_document_lifecycle context manager to yield test bucket/key
        mock_bridge.return_value.__enter__ = Mock(return_value=('test-bridge-bucket', 'bridge/test-job-123/sample.pdf'))
        mock_bridge.return_value.__exit__ = Mock(return_value=False)

        # Mock Textract start_document_analysis and get_document_analysis
        mock_textract_client.start_document_analysis.return_value = {
            'JobId': 'test-textract-job-123'
        }

        # Mock get_document_analysis to return SUCCEEDED immediately (no polling needed in tests)
        mock_textract_client.get_document_analysis.return_value = {
            'JobStatus': 'SUCCEEDED',
            'Blocks': [
                {'BlockType': 'PAGE', 'Id': 'page-1'},
                {'BlockType': 'LINE', 'Id': 'line-1', 'Text': 'Hello World', 'Confidence': 98.5},
                {'BlockType': 'LINE', 'Id': 'line-2', 'Text': 'This is a test document.', 'Confidence': 97.3}
            ],
            'DocumentMetadata': {'Pages': 1}
        }

        # Set up S3Service mock (instance returned when class is called)
        mock_s3_instance = Mock()
        mock_s3_class.return_value = mock_s3_instance

        # Set up DynamoDBService mock (instance returned when class is called)
        mock_ddb_instance = Mock()
        mock_ddb_class.return_value = mock_ddb_instance

        yield {
            'textract_client': mock_textract_client,
            's3_bridge_client': mock_s3_bridge_client,
            's3': mock_s3_instance,
            'dynamodb': mock_ddb_instance,
            'bridge': mock_bridge
        }


@pytest.fixture
def sample_textract_response():
    """Sample Textract response with multiple blocks (async API response)."""
    return {
        'JobStatus': 'SUCCEEDED',
        'Blocks': [
            {
                'BlockType': 'PAGE',
                'Id': 'page-1',
                'Confidence': 99.5
            },
            {
                'BlockType': 'LINE',
                'Id': 'line-1',
                'Text': 'Hello World',
                'Confidence': 98.5
            },
            {
                'BlockType': 'LINE',
                'Id': 'line-2',
                'Text': 'This is a test document.',
                'Confidence': 97.3
            },
            {
                'BlockType': 'WORD',
                'Id': 'word-1',
                'Text': 'Hello',
                'Confidence': 98.5
            }
        ]
    }


@pytest.fixture
def step_functions_event():
    """Sample Step Functions input event."""
    return {
        'jobId': 'test-job-123',
        'fileUrl': 's3://test-bucket/documents/sample.pdf',
        'schema': {'name': {'type': 'string'}}
    }


def test_ocr_extracts_markdown_from_textract_response(mock_env, mock_aws_clients, sample_textract_response, step_functions_event):
    """Test that OCR correctly extracts markdown text using to_markdown()."""
    from src.lambdas.ocr_task.handler import lambda_handler

    # Mock get_document_analysis to return our sample response
    mock_aws_clients['textract_client'].get_document_analysis.return_value = sample_textract_response
    mock_aws_clients['s3'].upload.return_value = None

    response = lambda_handler(step_functions_event, {})

    # Verify S3 upload was called with data
    assert mock_aws_clients['s3'].upload.called
    s3_call = mock_aws_clients['s3'].upload.call_args
    uploaded_content = json.loads(s3_call[1]['content'])

    # Spec: S3 JSON must contain both Textract response AND data
    assert 'data' in uploaded_content
    assert 'Blocks' in uploaded_content  # Textract response structure


def test_ocr_calculates_average_confidence(mock_env, mock_aws_clients, sample_textract_response, step_functions_event):
    """Test that confidence is calculated as average of LINE blocks."""
    from src.lambdas.ocr_task.handler import lambda_handler

    mock_aws_clients['textract_client'].get_document_analysis.return_value = sample_textract_response
    mock_aws_clients['s3'].upload.return_value = None

    response = lambda_handler(step_functions_event, {})

    # Expected average: (98.5 + 97.3) / 2 = 97.9
    assert response['confidence'] == pytest.approx(97.9, rel=0.1)


def test_ocr_result_does_not_contain_markdown_text(mock_env, mock_aws_clients, sample_textract_response, step_functions_event):
    """Test that OCRResult return value does NOT include markdown_text (only S3 reference)."""
    from src.lambdas.ocr_task.handler import lambda_handler

    mock_aws_clients['textract_client'].get_document_analysis.return_value = sample_textract_response
    mock_aws_clients['s3'].upload.return_value = None

    response = lambda_handler(step_functions_event, {})

    # Spec: Return must NOT include markdown_text (avoid Step Functions 256KB limit)
    assert 'markdown_text' not in response
    assert 'raw_text' not in response
    assert 's3_raw_result_key' in response
    assert response['job_id'] == 'test-job-123'


def test_ocr_s3_key_format(mock_env, mock_aws_clients, sample_textract_response, step_functions_event):
    """Test that S3 key follows format: ocr-results/{jobId}/textract-raw.json"""
    from src.lambdas.ocr_task.handler import lambda_handler

    mock_aws_clients['textract_client'].get_document_analysis.return_value = sample_textract_response
    mock_aws_clients['s3'].upload.return_value = None

    response = lambda_handler(step_functions_event, {})

    # Verify S3 upload key format
    s3_call = mock_aws_clients['s3'].upload.call_args
    assert s3_call[1]['key'] == 'ocr-results/test-job-123/textract-raw.json'
    assert s3_call[1]['bucket'] == 'test-bucket'


def test_ocr_includes_processing_time(mock_env, mock_aws_clients, sample_textract_response, step_functions_event):
    """Test that OCR result includes processing time metric."""
    from src.lambdas.ocr_task.handler import lambda_handler

    mock_aws_clients['textract_client'].get_document_analysis.return_value = sample_textract_response
    mock_aws_clients['s3'].upload.return_value = None

    response = lambda_handler(step_functions_event, {})

    assert 'ocr_processing_time_seconds' in response
    assert response['ocr_processing_time_seconds'] > 0


def test_ocr_includes_page_count(mock_env, mock_aws_clients, sample_textract_response, step_functions_event):
    """Test that page count is extracted from PAGE blocks."""
    from src.lambdas.ocr_task.handler import lambda_handler

    mock_aws_clients['textract_client'].get_document_analysis.return_value = sample_textract_response
    mock_aws_clients['s3'].upload.return_value = None

    response = lambda_handler(step_functions_event, {})

    # Sample response has 1 PAGE block
    assert response['page_count'] == 1


def test_ocr_does_not_update_status(mock_env, mock_aws_clients, sample_textract_response, step_functions_event):
    """Test that OCR task does not update job status (already RUNNING from doc validation)."""
    from src.lambdas.ocr_task.handler import lambda_handler

    mock_aws_clients['textract_client'].get_document_analysis.return_value = sample_textract_response
    mock_aws_clients['s3'].upload.return_value = None

    lambda_handler(step_functions_event, {})

    # Verify DynamoDB update was NOT called (status already set by doc_type_validation_task)
    assert not mock_aws_clients['dynamodb'].update_job.called


def test_ocr_parses_s3_url_correctly(mock_env, mock_aws_clients, sample_textract_response):
    """Test that S3 URL is correctly parsed to extract bucket and key."""
    from src.lambdas.ocr_task.handler import lambda_handler

    event = {
        'jobId': 'test-job-123',
        'fileUrl': 's3://my-bucket/path/to/document.pdf',
        'schema': {}
    }

    mock_aws_clients['textract_client'].get_document_analysis.return_value = sample_textract_response
    mock_aws_clients['s3'].upload.return_value = None

    lambda_handler(event, {})

    # Verify bridge_document_lifecycle was called with parsed bucket and key
    bridge_call = mock_aws_clients['bridge'].call_args
    assert bridge_call[0][1] == 'my-bucket'  # source_bucket
    assert bridge_call[0][2] == 'path/to/document.pdf'  # source_key


def test_ocr_error_handling_textract_failure(mock_env, mock_aws_clients, step_functions_event):
    """Test that Textract ClientError is properly handled and raised."""
    from src.lambdas.ocr_task.handler import lambda_handler

    # Simulate Textract error
    mock_aws_clients['textract_client'].start_document_analysis.side_effect = ClientError(
        {'Error': {'Code': 'InvalidParameterException', 'Message': 'Invalid document'}},
        'StartDocumentAnalysis'
    )

    # Should raise exception so Step Functions can catch it
    with pytest.raises(ClientError):
        lambda_handler(step_functions_event, {})


def test_ocr_uses_async_analysis_for_all_documents(mock_env, mock_aws_clients, step_functions_event):
    """Test that OCR uses async document analysis for all documents."""
    from src.lambdas.ocr_task.handler import lambda_handler

    # Mock Textract response with test data
    mock_textract_response = {
        'JobStatus': 'SUCCEEDED',
        'Blocks': [
            {'BlockType': 'PAGE', 'Id': '1'},
            {'BlockType': 'LINE', 'Id': '2', 'Text': 'Test Line 1', 'Confidence': 98.5},
            {'BlockType': 'LINE', 'Id': '3', 'Text': 'Test Line 2', 'Confidence': 97.3}
        ],
        'DocumentMetadata': {'Pages': 1}
    }

    mock_aws_clients['textract_client'].get_document_analysis.return_value = mock_textract_response
    mock_aws_clients['s3'].upload.return_value = None

    result = lambda_handler(step_functions_event, {})

    # Verify async analysis was called
    mock_aws_clients['textract_client'].start_document_analysis.assert_called_once()

    # Verify result contains expected data
    assert 'confidence' in result
    assert result['confidence'] == pytest.approx(97.9, rel=0.1)  # Average of 98.5 and 97.3
    assert 's3_raw_result_key' in result


def test_ocr_uses_to_markdown_method(mock_env, mock_aws_clients, sample_textract_response, step_functions_event):
    """Test that OCR converts Textract blocks to markdown format."""
    from src.lambdas.ocr_task.handler import lambda_handler

    # Mock response with rich text content
    rich_response = {
        'JobStatus': 'SUCCEEDED',
        'Blocks': [
            {'BlockType': 'PAGE', 'Id': 'page-1'},
            {'BlockType': 'LINE', 'Id': 'line-1', 'Text': '# Invoice', 'Confidence': 99.0},
            {'BlockType': 'LINE', 'Id': 'line-2', 'Text': '| Item | Price |', 'Confidence': 98.0},
            {'BlockType': 'LINE', 'Id': 'line-3', 'Text': '| A | $100 |', 'Confidence': 97.0}
        ],
        'DocumentMetadata': {'Pages': 1}
    }

    mock_aws_clients['textract_client'].get_document_analysis.return_value = rich_response
    mock_aws_clients['s3'].upload.return_value = None

    lambda_handler(step_functions_event, {})

    # Verify S3 upload was called with markdown data
    s3_call = mock_aws_clients['s3'].upload.call_args
    uploaded_content = json.loads(s3_call[1]['content'])
    assert '# Invoice' in uploaded_content['data']
    assert '| Item | Price |' in uploaded_content['data']


def test_ocr_uses_correct_features(mock_env, mock_aws_clients, step_functions_event):
    """Test that OCR enables LAYOUT and SIGNATURES features for better markdown extraction."""
    from src.lambdas.ocr_task.handler import lambda_handler

    mock_textract_response = {
        'JobStatus': 'SUCCEEDED',
        'Blocks': [{'BlockType': 'PAGE', 'Id': '1'}],
        'DocumentMetadata': {'Pages': 1}
    }

    mock_aws_clients['textract_client'].get_document_analysis.return_value = mock_textract_response
    mock_aws_clients['s3'].upload.return_value = None

    lambda_handler(step_functions_event, {})

    # Verify start_document_analysis was called with correct FeatureTypes
    call_args = mock_aws_clients['textract_client'].start_document_analysis.call_args
    feature_types = call_args[1]['FeatureTypes']

    assert 'LAYOUT' in feature_types
    assert 'SIGNATURES' in feature_types
    assert 'FORMS' in feature_types
    assert 'TABLES' in feature_types
