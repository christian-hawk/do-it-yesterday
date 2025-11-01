"""Document Type Validation Task Lambda - Validates document type via title on first page.

This Lambda validates that the expected document title (from schema) exists
on the first page of the PDF. This is a fail-fast mechanism to avoid processing
large documents (100+ pages) through expensive OCR and LLM if the document
type is incorrect.

Uses pypdfium2 to render the first page to PIL.Image and AWS Textract for OCR.
"""

import os
from typing import Any
from urllib.parse import urlparse

import boto3
import pypdfium2
from PIL import Image
from pydantic import BaseModel, Field
from textractor import Textractor

from src.shared.services import DynamoDBService
from src.shared.models import JobStatus
from src.shared.utils.logger import get_logger
from src.shared.utils.aws import temporary_aws_env


class DocumentTypeValidationResult(BaseModel):
    """Document type validation result."""
    valid: bool = Field(..., description="Whether the document passed validation")
    reason: str | None = Field(None, description="Reason for validation failure")
    title_found: bool = Field(..., description="Whether the expected title was found")
    page_text_preview: str | None = Field(None, description="Preview of first page text (for debugging)")


logger = get_logger("doc_type_validation_task")

BUCKET_NAME = os.environ['BUCKET_NAME']
JOBS_TABLE_NAME = os.environ['JOBS_TABLE_NAME']
ENV_ENDPOINT_URL = os.environ.get('AWS_ENDPOINT_URL')
IS_LOCAL_DEV = os.environ.get('IS_LOCAL_DEV', 'false').lower() == 'true'


def lambda_handler(event, context) -> dict[str, Any]:
    """Lambda handler for document validation task.

    Args:
        event: Step Functions input with jobId, fileUrl, schema.
        context: Lambda context object.

    Returns:
        ValidationResult dictionary with validation status.
    """
    job_id = event['jobId']
    file_url = event['fileUrl']
    schema = event.get('schema', {})

    expected_title = schema.get('title')

    dynamodb_service = DynamoDBService(table_name=JOBS_TABLE_NAME)

    logger.info(
        "Starting document validation",
        extra={"job_id": job_id, "expected_title": expected_title}
    )

    # Parse S3 location
    parsed_s3_file_url = urlparse(file_url)
    file_s3_bucket = parsed_s3_file_url.netloc
    file_s3_key = parsed_s3_file_url.path.lstrip('/')

    try:
        # Update job status
        dynamodb_service.update_job(job_id, {'status': JobStatus.RUNNING})

        if not expected_title:
            logger.warning(
                "No title specified in schema, skipping validation",
                extra={"job_id": job_id}
            )
            return DocumentTypeValidationResult(
                valid=True,
                reason="No title validation required (schema.title not provided)",
                title_found=False,
                page_text_preview=None
            ).model_dump()

        # Download PDF from S3
        logger.info(
            f"Downloading PDF from s3://{file_s3_bucket}/{file_s3_key}",
            extra={"job_id": job_id}
        )

        s3_client = boto3.client('s3', endpoint_url=ENV_ENDPOINT_URL)
        response = s3_client.get_object(Bucket=file_s3_bucket, Key=file_s3_key)
        pdf_bytes = response['Body'].read()

        first_page = _get_first_page(pdf_bytes, job_id)
        if not first_page:
            first_page_text = ""
        else:
            first_page_image = _render_page_to_image(first_page, job_id)
            first_page_text = _get_text_from_image_with_textractor(
                first_page_image, job_id
            )

        title_found = find_title_in_text(expected_title, first_page_text)

        if title_found:
            logger.info(
                f"Document validation passed: title '{expected_title}' found on first page",
                extra={"job_id": job_id}
            )
            return DocumentTypeValidationResult(
                valid=True,
                reason=None,
                title_found=True,
                page_text_preview=first_page_text[:200]
            ).model_dump()
        else:
            logger.warning(
                f"Document validation failed: title '{expected_title}' NOT found on first page",
                extra={"job_id": job_id}
            )
            return DocumentTypeValidationResult(
                valid=False,
                reason=f"Expected document title '{expected_title}' not found on first page",
                title_found=False,
                page_text_preview=first_page_text[:200]
            ).model_dump()

    except Exception as e:
        logger.error(
            f"Error in document validation: {str(e)}",
            extra={"job_id": job_id},
            exc_info=True
        )
        raise


def _get_first_page(pdf_bytes: bytes, job_id: str) -> pypdfium2.PdfPage | None:
    """Gets the first page from a PDF.

    Args:
        pdf_bytes: The bytes of the original PDF.
        job_id: Job ID for logging.

    Returns:
        The first page object, or None if no pages.
    """
    logger.info("Getting first page from PDF", extra={"job_id": job_id})
    pdf_doc = pypdfium2.PdfDocument(pdf_bytes)

    if len(pdf_doc) == 0:
        logger.warning("PDF has no pages", extra={"job_id": job_id})
        return None

    logger.info("First page retrieved", extra={"job_id": job_id})
    return pdf_doc[0]


def _render_page_to_image(page: pypdfium2.PdfPage, job_id: str) -> Image.Image:
    """Renders a PDF page to a PIL Image.

    Args:
        page: A pypdfium2 PdfPage object.
        job_id: Job ID for logging.

    Returns:
        A PIL Image of the rendered page.
    """
    logger.info("Rendering page to image", extra={"job_id": job_id})
    pil_image = page.render(scale=2).to_pil()
    logger.info(
        f"Page rendered ({pil_image.size[0]}x{pil_image.size[1]} pixels)",
        extra={"job_id": job_id}
    )
    return pil_image


def find_title_in_text(title: str, text: str) -> bool:
    """Searches for title in text with whitespace normalization.

    Normalizes both title and text by collapsing multiple whitespace
    characters (spaces, newlines, tabs) into single spaces, then performs
    case-insensitive substring search.

    Args:
        title: The title to search for.
        text: The text to search in.

    Returns:
        True if title is found in text (case-insensitive, whitespace-normalized).
    """
    import re

    # Normalize whitespace: collapse multiple spaces/newlines/tabs to single space
    normalized_title = re.sub(r'\s+', ' ', title).strip().lower()
    normalized_text = re.sub(r'\s+', ' ', text).strip().lower()

    return normalized_title in normalized_text


def _get_text_from_image_with_textractor(image: Image.Image, job_id: str) -> str:
    """Extracts text from a PIL Image using the Textractor library.

    Args:
        image: A PIL Image object.
        job_id: Job ID for logging.

    Returns:
        The extracted text.
    """
    logger.info("Sending image to Textract for OCR", extra={"job_id": job_id})

    with temporary_aws_env(remove_endpoint=IS_LOCAL_DEV, remove_session_token=IS_LOCAL_DEV):
        extractor = Textractor()
        document = extractor.detect_document_text(file_source=image)
        text = document.text

    logger.info(
        f"Extracted {len(text)} characters from image via Textractor",
        extra={"job_id": job_id}
    )
    return text
