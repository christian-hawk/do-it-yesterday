"""Unit tests for Document Type Validation Task Lambda."""

import io
import pytest
from unittest.mock import Mock, patch, MagicMock


@pytest.fixture
def mock_env(monkeypatch):
    """Set up environment variables for tests."""
    monkeypatch.setenv("JOBS_TABLE_NAME", "test-jobs-table")
    monkeypatch.setenv("BUCKET_NAME", "test-bucket")
    monkeypatch.setenv("AWS_ENDPOINT_URL", "http://localhost:4566")
    monkeypatch.setenv("IS_LOCAL_DEV", "false")


@pytest.fixture
def mock_aws_clients():
    """Mock AWS clients and other libraries in the handler module."""
    with patch('src.lambdas.doc_type_validation_task.handler.boto3') as mock_boto3, \
         patch('src.lambdas.doc_type_validation_task.handler.pypdfium2') as mock_pypdfium2:

        # Mock S3 client
        mock_s3_client = Mock()
        # Mock Textract client
        mock_textract_client = Mock()

        # boto3.client() should return different clients based on the service name
        def client_factory(service_name, **kwargs):
            if service_name == 's3':
                return mock_s3_client
            elif service_name == 'textract':
                return mock_textract_client
            return Mock()

        mock_boto3.client.side_effect = client_factory

        # Mock S3 get_object response
        mock_response = {'Body': Mock()}
        mock_response['Body'].read = Mock(return_value=b'fake-pdf-content')
        mock_s3_client.get_object.return_value = mock_response

        # Set up pypdfium2 mocks
        mock_pdf_doc = MagicMock()
        mock_pdf_page = Mock()
        mock_rendered_page = Mock()
        mock_pil_image = Mock()
        mock_pil_image.size = (1224, 1584)  # Mock image size for logging

        # Chain: PdfDocument -> page -> render -> to_pil
        mock_rendered_page.to_pil.return_value = mock_pil_image
        mock_pdf_page.render.return_value = mock_rendered_page
        mock_pdf_doc.__getitem__.return_value = mock_pdf_page
        mock_pdf_doc.__len__.return_value = 1
        mock_pypdfium2.PdfDocument.return_value = mock_pdf_doc

        yield {
            's3_client': mock_s3_client,
            'textract_client': mock_textract_client,
            'pypdfium2': mock_pypdfium2
        }


@pytest.fixture
def step_functions_event():
    """Sample Step Functions input event with schema containing title."""
    return {
        'jobId': 'test-job-123',
        'fileUrl': 's3://test-bucket/documents/sample.pdf',
        'schema': {'title': 'Invoice'}
    }


@pytest.fixture
def event_without_title():
    """Sample Step Functions input event without title in schema."""
    return {
        'jobId': 'test-job-456',
        'fileUrl': 's3://test-bucket/documents/sample.pdf',
        'schema': {}
    }


def test_validation_passes_when_title_found(mock_env, mock_aws_clients, step_functions_event):
    """Test that validation passes when expected title is found on first page."""
    from src.lambdas.doc_type_validation_task.handler import lambda_handler

    # Mock Textract detect_document_text response
    mock_textract_response = {
        'Blocks': [
            {'BlockType': 'LINE', 'Text': 'INVOICE'},
            {'BlockType': 'LINE', 'Text': 'Date: 2024-01-01'}
        ]
    }
    mock_aws_clients['textract_client'].detect_document_text.return_value = mock_textract_response

    result = lambda_handler(step_functions_event, None)

    assert result['valid'] is True
    assert result['title_found'] is True
    assert 'INVOICE' in result['page_text_preview']


def test_validation_fails_when_title_not_found(mock_env, mock_aws_clients, step_functions_event):
    """Test that validation fails when expected title is NOT found on first page."""
    from src.lambdas.doc_type_validation_task.handler import lambda_handler

    # Mock Textract detect_document_text response with wrong title
    mock_textract_response = {
        'Blocks': [
            {'BlockType': 'LINE', 'Text': 'RECEIPT'},
            {'BlockType': 'LINE', 'Text': 'Date: 2024-01-01'}
        ]
    }
    mock_aws_clients['textract_client'].detect_document_text.return_value = mock_textract_response

    result = lambda_handler(step_functions_event, None)

    assert result['valid'] is False
    assert result['title_found'] is False
    assert 'not found' in result['reason']
    assert 'RECEIPT' in result['page_text_preview']


def test_validation_passes_when_title_case_insensitive_match(mock_env, mock_aws_clients, step_functions_event):
    """Test that validation is case-insensitive."""
    from src.lambdas.doc_type_validation_task.handler import lambda_handler

    # Mock Textract detect_document_text response with lowercase title
    mock_textract_response = {
        'Blocks': [
            {'BlockType': 'LINE', 'Text': 'invoice'},
            {'BlockType': 'LINE', 'Text': 'Date: 2024-01-01'}
        ]
    }
    mock_aws_clients['textract_client'].detect_document_text.return_value = mock_textract_response

    result = lambda_handler(step_functions_event, None)

    assert result['valid'] is True
    assert result['title_found'] is True


def test_validation_rejected_when_no_title_in_schema(mock_env, mock_aws_clients, event_without_title):
    """Test that validation is rejected when schema doesn't contain title."""
    from src.lambdas.doc_type_validation_task.handler import lambda_handler

    result = lambda_handler(event_without_title, None)

    assert result['valid'] is False
    assert result['title_found'] is False
    assert 'schema.title not provided' in result['reason']
    mock_aws_clients['s3_client'].get_object.assert_not_called()


def test_validation_handles_empty_pdf(mock_env, mock_aws_clients, step_functions_event):
    """Test that validation handles PDF with no pages gracefully."""
    from src.lambdas.doc_type_validation_task.handler import lambda_handler

    # Mock PDF with 0 pages
    mock_pdf_doc = mock_aws_clients['pypdfium2'].PdfDocument.return_value
    mock_pdf_doc.__len__.return_value = 0

    result = lambda_handler(step_functions_event, None)

    assert result['valid'] is False
    assert result['title_found'] is False
    assert 'not found' in result['reason']


def test_validation_raises_exception_on_textract_error(mock_env, mock_aws_clients, step_functions_event):
    """Test that validation raises exception when Textract fails."""
    from src.lambdas.doc_type_validation_task.handler import lambda_handler

    mock_aws_clients['textract_client'].detect_document_text.side_effect = Exception("Textract API error")

    with pytest.raises(Exception, match="Textract API error"):
        lambda_handler(step_functions_event, None)


def test_find_title_in_text_with_normal_text():
    """Test finding title in normal text without extra whitespace."""
    from src.lambdas.doc_type_validation_task.handler import find_title_in_text

    title = "FOCUSED UNIT TITLE"
    text = "FOCUSED UNIT TITLE and some other content"

    assert find_title_in_text(title, text) is True


def test_find_title_in_text_with_line_breaks():
    """Test finding title in text with multiple line breaks between words."""
    from src.lambdas.doc_type_validation_task.handler import find_title_in_text

    title = "FOCUSED UNIT TITLE"
    text = "FOCUSED UNIT\n\n\nTITLE\n\n\nand some other content"

    assert find_title_in_text(title, text) is True


def test_find_title_in_text_case_insensitive():
    """Test finding title is case insensitive."""
    from src.lambdas.doc_type_validation_task.handler import find_title_in_text

    title = "Focused Unit Title"
    text = "focused unit\n\n\ntitle\n\n\nand content"

    assert find_title_in_text(title, text) is True


def test_find_title_in_text_not_found():
    """Test returns False when title is not found."""
    from src.lambdas.doc_type_validation_task.handler import find_title_in_text

    title = "INVOICE"
    text = "FOCUSED UNIT\n\n\nTITLE\n\n\nand some other content"

    assert find_title_in_text(title, text) is False


def test_find_title_in_text_with_extra_spaces():
    """Test finding title with extra spaces in text."""
    from src.lambdas.doc_type_validation_task.handler import find_title_in_text

    title = "FOCUSED UNIT TITLE"
    text = "FOCUSED    UNIT\n\n\n   TITLE   \n\n\nand content"

    assert find_title_in_text(title, text) is True


def test_find_title_in_text_with_content_before():
    """Test finding title when there is content before the title."""
    from src.lambdas.doc_type_validation_task.handler import find_title_in_text

    title = "FOCUSED UNIT TITLE"
    text = "Some header text\nCompany Name\n\n\nFOCUSED UNIT\n\n\nTITLE\n\n\nand content"

    assert find_title_in_text(title, text) is True


def test_find_title_in_text_with_linebreaks_before():
    """Test finding title when there are multiple line breaks before the title."""
    from src.lambdas.doc_type_validation_task.handler import find_title_in_text

    title = "INVOICE DOCUMENT"
    text = "\n\n\n\n\nINVOICE\n\n\nDOCUMENT\n\n\nDate: 2024"

    assert find_title_in_text(title, text) is True
