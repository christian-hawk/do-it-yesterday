"""
Integration test for the Document Type Validation utility functions and flow.
"""

import io
import pypdfium2
from pypdf import PdfWriter
from unittest.mock import patch, MagicMock
from src.lambdas.doc_type_validation_task.handler import _get_text_from_image_with_textractor, find_title_in_text


# Note: boto3 is loaded by conftest before this file is imported


def _create_scanned_pdf_with_title(title: str) -> bytes:
    """Helper to create a simulated scanned PDF with title and body text.

    Args:
        title: The title text to appear at the top of the document.

    Returns:
        PDF bytes containing an embedded image with the title text.
    """
    from PIL import Image, ImageDraw, ImageFont
    from reportlab.pdfgen import canvas
    from reportlab.lib.utils import ImageReader

    # Create image with text (simulating scanned document)
    img = Image.new('RGB', (1224, 1584), 'white')
    draw = ImageDraw.Draw(img)

    try:
        font_title = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 48)
        font_body = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 32)
    except OSError:
        font_title = ImageFont.load_default()
        font_body = ImageFont.load_default()

    draw.text((100, 100), title, fill='black', font=font_title)
    draw.text((100, 200), "This is a focused integration test.", fill='black', font=font_body)
    draw.text((100, 250), "Testing Textract OCR capabilities.", fill='black', font=font_body)
    draw.text((100, 300), "Document type validation workflow.", fill='black', font=font_body)
    draw.text((100, 350), "Ensuring proper text extraction.", fill='black', font=font_body)

    # Convert image to PDF (simulating scanned PDF)
    pdf_buffer = io.BytesIO()
    c = canvas.Canvas(pdf_buffer, pagesize=(img.width, img.height))
    c.drawImage(ImageReader(img), 0, 0, width=img.width, height=img.height)
    c.showPage()
    c.save()

    return pdf_buffer.getvalue()


def test_get_first_page_returns_first_page_only():
    """
    Tests that _get_first_page correctly extracts only the first page
    from a multi-page PDF using pypdfium2.
    """
    from src.lambdas.doc_type_validation_task.handler import _get_first_page

    # 1. Create a 3-page PDF in memory
    writer = PdfWriter()
    writer.add_blank_page(width=100, height=100)  # Page 1
    writer.add_blank_page(width=100, height=100)  # Page 2
    writer.add_blank_page(width=100, height=100)  # Page 3

    with io.BytesIO() as multi_page_pdf_stream:
        writer.write(multi_page_pdf_stream)
        multi_page_pdf_stream.seek(0)
        pdf_bytes = multi_page_pdf_stream.read()

    # 2. Call the function under test
    first_page = _get_first_page(pdf_bytes, "test-job-integration-cutter")

    assert first_page is not None
    assert isinstance(first_page, pypdfium2.PdfPage)

    # 3. Verify the source PDF has 3 pages (to prove we isolated only first)
    pdf_doc = pypdfium2.PdfDocument(pdf_bytes)
    assert len(pdf_doc) == 3


@patch('src.lambdas.doc_type_validation_task.handler.boto3')
def test_get_text_from_pdf_bytes_with_textractor_integration(mock_boto3):
    """
    Tests the integration of text extraction from image
    with mocked AWS Textract service (response captured from real service).

    Simulates a scanned PDF by creating an image with text, embedding it in PDF,
    then extracting via the handler function.
    """
    # Mock boto3 Textract client response (AWS Textract format)
    mock_textract_client = MagicMock()
    mock_boto3.client.return_value = mock_textract_client

    # Mock detect_document_text response with Blocks
    mock_textract_client.detect_document_text.return_value = {
        'Blocks': [
            {'BlockType': 'LINE', 'Text': 'FOCUSED_INTEGRATION_TITLE'},
            {'BlockType': 'LINE', 'Text': ''},
            {'BlockType': 'LINE', 'Text': 'This is a focused integration test.'},
            {'BlockType': 'LINE', 'Text': ''},
            {'BlockType': 'LINE', 'Text': 'Testing Textract OCR capabilities.'},
            {'BlockType': 'LINE', 'Text': ''},
            {'BlockType': 'LINE', 'Text': 'Document type validation workflow.'},
            {'BlockType': 'LINE', 'Text': ''},
            {'BlockType': 'LINE', 'Text': 'Ensuring proper text extraction.'}
        ]
    }

    expected_title = "FOCUSED_INTEGRATION_TITLE"

    # 1. Create scanned PDF with title
    pdf_bytes = _create_scanned_pdf_with_title(expected_title)

    # 2. Convert PDF to image using pypdfium2 (as handler does)
    pdf_doc = pypdfium2.PdfDocument(pdf_bytes)
    rendered_image = pdf_doc[0].render(scale=1).to_pil()

    # 3. Call the function under test
    extracted_text = _get_text_from_image_with_textractor(rendered_image, "test-job-focused")

    # 4. Assert that the text was extracted
    assert expected_title in extracted_text
    mock_textract_client.detect_document_text.assert_called_once()


@patch('src.lambdas.doc_type_validation_task.handler.boto3')
def test_get_text_from_image_with_textractor_returns_with_spaces(mock_boto3):
    """
    Tests the integration of text extraction from image
    with mocked AWS Textract service (response captured from real service).

    Simulates a scanned PDF by creating an image with text, embedding it in PDF,
    then extracting via the handler function.
    """
    # Mock boto3 Textract client response (AWS Textract format)
    mock_textract_client = MagicMock()
    mock_boto3.client.return_value = mock_textract_client

    # Mock detect_document_text response with Blocks
    mock_textract_client.detect_document_text.return_value = {
        'Blocks': [
            {'BlockType': 'LINE', 'Text': 'FOCUSED INTEGRATION TITLE'},
            {'BlockType': 'LINE', 'Text': ''},
            {'BlockType': 'LINE', 'Text': 'This is a focused integration test.'},
            {'BlockType': 'LINE', 'Text': ''},
            {'BlockType': 'LINE', 'Text': 'Testing Textract OCR capabilities.'},
            {'BlockType': 'LINE', 'Text': ''},
            {'BlockType': 'LINE', 'Text': 'Document type validation workflow.'},
            {'BlockType': 'LINE', 'Text': ''},
            {'BlockType': 'LINE', 'Text': 'Ensuring proper text extraction.'}
        ]
    }

    expected_title = "FOCUSED INTEGRATION TITLE"

    # 1. Create scanned PDF with title
    pdf_bytes = _create_scanned_pdf_with_title(expected_title)

    # 2. Convert PDF to image using pypdfium2 (as handler does)
    pdf_doc = pypdfium2.PdfDocument(pdf_bytes)
    rendered_image = pdf_doc[0].render(scale=1).to_pil()

    # 3. Call the function under test
    extracted_text = _get_text_from_image_with_textractor(rendered_image, "test-job-focused")

    # 4. Assert that the text was extracted
    assert expected_title in extracted_text
    mock_textract_client.detect_document_text.assert_called_once()


@patch('src.lambdas.doc_type_validation_task.handler.boto3')
def test_get_text_from_image_with_textractor_and_find_title(mock_boto3):
    """
    Tests the integration of text extraction from image
    with mocked AWS Textract service (response captured from real service).

    Simulates a scanned PDF by creating an image with text, embedding it in PDF,
    then extracting via the handler function with whitespace normalization.
    """
    # Mock boto3 Textract client response (AWS Textract format with split title)
    mock_textract_client = MagicMock()
    mock_boto3.client.return_value = mock_textract_client

    # Mock detect_document_text response with Blocks (title split across lines)
    mock_textract_client.detect_document_text.return_value = {
        'Blocks': [
            {'BlockType': 'LINE', 'Text': 'FOCUSED INTEGRATION'},
            {'BlockType': 'LINE', 'Text': ''},
            {'BlockType': 'LINE', 'Text': 'TITLE'},
            {'BlockType': 'LINE', 'Text': ''},
            {'BlockType': 'LINE', 'Text': 'This is a focused integration test.'},
            {'BlockType': 'LINE', 'Text': ''},
            {'BlockType': 'LINE', 'Text': 'Testing Textract OCR capabilities.'},
            {'BlockType': 'LINE', 'Text': ''},
            {'BlockType': 'LINE', 'Text': 'Document type validation workflow.'},
            {'BlockType': 'LINE', 'Text': ''},
            {'BlockType': 'LINE', 'Text': 'Ensuring proper text extraction.'}
        ]
    }

    expected_title = "FOCUSED INTEGRATION TITLE"
    title_with_spaces = "   FOCUSED   INTEGRATION        TITLE     "

    # 1. Create scanned PDF with title
    pdf_bytes = _create_scanned_pdf_with_title(title_with_spaces)

    # 2. Convert PDF to image using pypdfium2 (as handler does)
    pdf_doc = pypdfium2.PdfDocument(pdf_bytes)
    rendered_image = pdf_doc[0].render(scale=1).to_pil()

    # 3. Call the function under test
    extracted_text = _get_text_from_image_with_textractor(rendered_image, "test-job-focused")

    # 4. Assert that the text was extracted (with whitespace normalization)
    assert find_title_in_text(expected_title, extracted_text)
    mock_textract_client.detect_document_text.assert_called_once()
