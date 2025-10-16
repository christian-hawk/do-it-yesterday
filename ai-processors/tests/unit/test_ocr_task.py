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


@pytest.fixture
def mock_aws_clients():
    """Mock AWS clients in the handler module."""
    with patch('src.lambdas.ocr_task.handler.Textractor') as mock_textractor_class, \
         patch('src.lambdas.ocr_task.handler.S3Service') as mock_s3_class, \
         patch('src.lambdas.ocr_task.handler.DynamoDBService') as mock_ddb_class:

        # Set up Textractor mock
        mock_extractor = Mock()
        mock_textractor_class.return_value = mock_extractor

        # Mock document response
        mock_document = Mock()
        mock_document.to_markdown.return_value = "# Hello World\n\nThis is a test document."
        mock_document.response = {
            'Blocks': [],
            'DocumentMetadata': {'Pages': 1}
        }
        mock_document.pages = [Mock()]  # Single page

        mock_extractor.start_document_analysis.return_value = mock_document

        # Set up S3Service mock (instance returned when class is called)
        mock_s3_instance = Mock()
        mock_s3_class.return_value = mock_s3_instance

        # Set up DynamoDBService mock (instance returned when class is called)
        mock_ddb_instance = Mock()
        mock_ddb_class.return_value = mock_ddb_instance

        yield {
            'textractor_class': mock_textractor_class,
            'extractor': mock_extractor,
            'document': mock_document,
            's3': mock_s3_instance,
            'dynamodb': mock_ddb_instance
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

    # Set up mock document with blocks
    mock_aws_clients['document'].response = sample_textract_response
    mock_aws_clients['document'].to_markdown.return_value = '# Hello World\n\nThis is a test document.'
    mock_aws_clients['s3'].upload.return_value = None

    response = lambda_handler(step_functions_event, {})

    # Verify S3 upload was called with markdown_text
    assert mock_aws_clients['s3'].upload.called
    s3_call = mock_aws_clients['s3'].upload.call_args
    uploaded_content = json.loads(s3_call[1]['content'])

    # Spec: S3 JSON must contain both Textract response AND markdown_text
    assert 'markdown_text' in uploaded_content
    assert uploaded_content['markdown_text'] == '# Hello World\n\nThis is a test document.'
    assert 'Blocks' in uploaded_content  # Textract response structure


def test_ocr_calculates_average_confidence(mock_env, mock_aws_clients, sample_textract_response, step_functions_event):
    """Test that confidence is calculated as average of LINE blocks."""
    from src.lambdas.ocr_task.handler import lambda_handler

    mock_aws_clients['document'].response = sample_textract_response
    mock_aws_clients['document'].to_markdown.return_value = '# Hello World\n\nThis is a test document.'
    mock_aws_clients['s3'].upload.return_value = None

    response = lambda_handler(step_functions_event, {})

    # Expected average: (98.5 + 97.3) / 2 = 97.9
    assert response['confidence'] == pytest.approx(97.9, rel=0.1)


def test_ocr_result_does_not_contain_markdown_text(mock_env, mock_aws_clients, sample_textract_response, step_functions_event):
    """Test that OCRResult return value does NOT include markdown_text (only S3 reference)."""
    from src.lambdas.ocr_task.handler import lambda_handler

    mock_aws_clients['document'].response = sample_textract_response
    mock_aws_clients['document'].to_markdown.return_value = '# Hello World\n\nThis is a test document.'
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

    mock_aws_clients['document'].response = sample_textract_response
    mock_aws_clients['document'].to_markdown.return_value = '# Hello World\n\nThis is a test document.'
    mock_aws_clients['s3'].upload.return_value = None

    response = lambda_handler(step_functions_event, {})

    # Verify S3 upload key format
    s3_call = mock_aws_clients['s3'].upload.call_args
    assert s3_call[1]['key'] == 'ocr-results/test-job-123/textract-raw.json'
    assert s3_call[1]['bucket'] == 'test-bucket'


def test_ocr_includes_processing_time(mock_env, mock_aws_clients, sample_textract_response, step_functions_event):
    """Test that OCR result includes processing time metric."""
    from src.lambdas.ocr_task.handler import lambda_handler

    mock_aws_clients['document'].response = sample_textract_response
    mock_aws_clients['document'].to_markdown.return_value = '# Hello World\n\nThis is a test document.'
    mock_aws_clients['s3'].upload.return_value = None

    response = lambda_handler(step_functions_event, {})

    assert 'ocr_processing_time_seconds' in response
    assert response['ocr_processing_time_seconds'] > 0


def test_ocr_includes_page_count(mock_env, mock_aws_clients, sample_textract_response, step_functions_event):
    """Test that page count is extracted from PAGE blocks."""
    from src.lambdas.ocr_task.handler import lambda_handler

    mock_aws_clients['document'].response = sample_textract_response
    mock_aws_clients['document'].to_markdown.return_value = '# Hello World\n\nThis is a test document.'
    mock_aws_clients['document'].pages = [Mock()]  # 1 page
    mock_aws_clients['s3'].upload.return_value = None

    response = lambda_handler(step_functions_event, {})

    # Sample response has 1 PAGE block
    assert response['page_count'] == 1


def test_ocr_updates_dynamodb_status_to_running(mock_env, mock_aws_clients, sample_textract_response, step_functions_event):
    """Test that DynamoDB job status is updated to RUNNING at start."""
    from src.lambdas.ocr_task.handler import lambda_handler

    mock_aws_clients['document'].response = sample_textract_response
    mock_aws_clients['document'].to_markdown.return_value = '# Hello World\n\nThis is a test document.'
    mock_aws_clients['s3'].upload.return_value = None

    lambda_handler(step_functions_event, {})

    # Verify DynamoDB update was called with status = RUNNING
    assert mock_aws_clients['dynamodb'].update_job.called
    update_call = mock_aws_clients['dynamodb'].update_job.call_args
    assert update_call[0][0] == 'test-job-123'  # job_id
    assert update_call[0][1]['status'] == 'RUNNING'


def test_ocr_parses_s3_url_correctly(mock_env, mock_aws_clients, sample_textract_response):
    """Test that S3 URL is correctly parsed to extract bucket and key."""
    from src.lambdas.ocr_task.handler import lambda_handler

    event = {
        'jobId': 'test-job-123',
        'fileUrl': 's3://my-bucket/path/to/document.pdf',
        'schema': {}
    }

    mock_aws_clients['document'].response = sample_textract_response
    mock_aws_clients['document'].to_markdown.return_value = '# Test text'
    mock_aws_clients['s3'].upload.return_value = None

    lambda_handler(event, {})

    # Verify Textractor was called with correct S3 path
    extractor_call = mock_aws_clients['extractor'].start_document_analysis.call_args
    assert 'my-bucket/path/to/document.pdf' in extractor_call[1]['file_source']


def test_ocr_error_handling_textract_failure(mock_env, mock_aws_clients, step_functions_event):
    """Test that Textract ClientError is properly handled and raised."""
    from src.lambdas.ocr_task.handler import lambda_handler

    # Simulate Textract error
    mock_aws_clients['extractor'].start_document_analysis.side_effect = ClientError(
        {'Error': {'Code': 'InvalidParameterException', 'Message': 'Invalid document'}},
        'StartDocumentAnalysis'
    )

    # Should raise exception so Step Functions can catch it
    with pytest.raises(ClientError):
        lambda_handler(step_functions_event, {})


def test_ocr_uses_async_analysis_for_all_documents(mock_env, mock_aws_clients, step_functions_event):
    """Test that OCR uses async document analysis for all documents."""
    from src.lambdas.ocr_task.handler import lambda_handler

    # Mock document with test data
    mock_doc = Mock()
    mock_doc.to_markdown.return_value = '# Test Line 1\n\nTest Line 2'
    mock_doc.response = {
        'Blocks': [
            {'BlockType': 'PAGE', 'Id': '1'},
            {'BlockType': 'LINE', 'Id': '2', 'Text': 'Test Line 1', 'Confidence': 98.5},
            {'BlockType': 'LINE', 'Id': '3', 'Text': 'Test Line 2', 'Confidence': 97.3}
        ],
        'DocumentMetadata': {'Pages': 1}
    }
    mock_doc.pages = [Mock()]

    mock_aws_clients['extractor'].start_document_analysis.return_value = mock_doc
    mock_aws_clients['s3'].upload.return_value = None

    result = lambda_handler(step_functions_event, {})

    # Verify async analysis was called
    mock_aws_clients['extractor'].start_document_analysis.assert_called_once()

    # Verify result contains expected data
    assert 'confidence' in result
    assert result['confidence'] == pytest.approx(97.9, rel=0.1)  # Average of 98.5 and 97.3
    assert 's3_raw_result_key' in result


def test_ocr_uses_to_markdown_method(mock_env, mock_aws_clients, sample_textract_response, step_functions_event):
    """Test that OCR uses to_markdown() method instead of get_text()."""
    from src.lambdas.ocr_task.handler import lambda_handler

    mock_aws_clients['document'].response = sample_textract_response
    mock_aws_clients['document'].to_markdown.return_value = '# Invoice\n\n| Item | Price |\n|------|-------|\n| A | $100 |'
    mock_aws_clients['s3'].upload.return_value = None

    lambda_handler(step_functions_event, {})

    # Verify to_markdown was called (not get_text)
    mock_aws_clients['document'].to_markdown.assert_called_once()


def test_ocr_uses_layout_and_signatures_features(mock_env, mock_aws_clients, step_functions_event):
    """Test that OCR enables LAYOUT and SIGNATURES features for better markdown extraction."""
    from src.lambdas.ocr_task.handler import lambda_handler
    from textractor.data.constants import TextractFeatures

    mock_doc = Mock()
    mock_doc.to_markdown.return_value = '# Test Document'
    mock_doc.response = {'Blocks': [], 'DocumentMetadata': {'Pages': 1}}
    mock_doc.pages = [Mock()]

    mock_aws_clients['extractor'].start_document_analysis.return_value = mock_doc
    mock_aws_clients['s3'].upload.return_value = None

    lambda_handler(step_functions_event, {})

    # Verify start_document_analysis was called with LAYOUT and SIGNATURES
    call_args = mock_aws_clients['extractor'].start_document_analysis.call_args
    features = call_args[1]['features']

    assert TextractFeatures.LAYOUT in features
    assert TextractFeatures.SIGNATURES in features
    assert TextractFeatures.TABLES in features
    assert TextractFeatures.FORMS in features
