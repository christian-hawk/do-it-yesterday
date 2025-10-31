"""Document Validation Task Lambda - Validates document title on first page.

This Lambda validates that the expected document title (from schema) exists
on the first page of the PDF. This is a fail-fast mechanism to avoid processing
large documents (100+ pages) through expensive OCR and LLM if the document
type is incorrect.

Uses pdfplumber for lightweight text extraction (no Textract needed).
"""

import io
import json
import os
from typing import Any
from urllib.parse import urlparse

import boto3
import pdfplumber
from pydantic import BaseModel, Field

from src.shared.services import S3Service, DynamoDBService
from src.shared.models import JobStatus
from src.shared.utils import get_logger


class ValidationResult(BaseModel):
    """Document validation result."""
    valid: bool = Field(..., description="Whether the document passed validation")
    reason: str | None = Field(None, description="Reason for validation failure")
    title_found: bool = Field(..., description="Whether the expected title was found")
    page_text_preview: str | None = Field(None, description="Preview of first page text (for debugging)")


logger = get_logger("document_validation_task")

BUCKET_NAME = os.environ['BUCKET_NAME']
JOBS_TABLE_NAME = os.environ['JOBS_TABLE_NAME']
ENV_ENDPOINT_URL = os.environ.get('AWS_ENDPOINT_URL')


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

    s3_service = S3Service()
    dynamodb_service = DynamoDBService(table_name=JOBS_TABLE_NAME)

    logger.info(
        "Starting document validation",
        extra={"job_id": job_id, "expected_title": expected_title}
    )

    # Parse S3 location
    parsed_url = urlparse(file_url)
    bucket = parsed_url.netloc
    key = parsed_url.path.lstrip('/')

    try:
        # Update job status
        dynamodb_service.update_job(job_id, {'status': JobStatus.RUNNING})

        if not expected_title:
            logger.warning(
                "No title specified in schema, skipping validation",
                extra={"job_id": job_id}
            )
            return ValidationResult(
                valid=True,
                reason="No title validation required (schema.title not provided)",
                title_found=False
            ).model_dump()

        # Download PDF from S3
        logger.info(
            f"Downloading PDF from s3://{bucket}/{key}",
            extra={"job_id": job_id}
        )

        s3_client = boto3.client('s3', endpoint_url=ENV_ENDPOINT_URL)
        response = s3_client.get_object(Bucket=bucket, Key=key)
        pdf_bytes = response['Body'].read()

        # Extract text from first page only
        first_page_text = _extract_first_page_text(pdf_bytes, job_id)

        # Check if title exists in first page text (case-insensitive)
        title_found = expected_title.lower() in first_page_text.lower()

        if title_found:
            logger.info(
                f"Document validation passed: title '{expected_title}' found on first page",
                extra={"job_id": job_id}
            )
            return ValidationResult(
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
            return ValidationResult(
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


def _extract_first_page_text(pdf_bytes: bytes, job_id: str) -> str:
    """Extract text from first page of PDF using pdfplumber.

    Args:
        pdf_bytes: PDF file content as bytes.
        job_id: Job ID for logging.

    Returns:
        str: Text extracted from first page.

    Raises:
        Exception: If PDF parsing fails.
    """
    try:
        with pdfplumber.open(io.BytesIO(pdf_bytes)) as pdf:
            if not pdf.pages:
                logger.warning("PDF has no pages", extra={"job_id": job_id})
                return ""

            first_page = pdf.pages[0]
            text = first_page.extract_text() or ""

            logger.info(
                f"Extracted {len(text)} characters from first page",
                extra={"job_id": job_id}
            )

            return text

    except Exception as e:
        logger.error(
            f"Failed to extract text from PDF: {str(e)}",
            extra={"job_id": job_id},
            exc_info=True
        )
        raise
