"""OCR Task Lambda - Textract document processing.

Processes documents using AWS Textract OCR and saves results to S3.

This Lambda uses a HYBRID approach:
- When IS_LOCAL_DEV=true, uses LocalStack S3 for reading/writing documents and results
- Real AWS Textract for OCR processing
- Real AWS S3 (temporary bridge bucket) for Textract access
"""

import json
import os
import time
from typing import Any
import boto3
from urllib.parse import urlparse
from botocore.exceptions import ClientError
from contextlib import contextmanager
from pydantic import BaseModel, Field

from src.shared.models import OCRResult
from src.shared.services import S3Service, DynamoDBService
from src.shared.utils import get_logger


class TextractAnalysisResult(BaseModel):
    """Textract analysis result (in-memory data)."""
    data: str = Field(..., description="Extracted text in Markdown format")
    blocks: list[dict] = Field(..., description="Textract blocks (AWS format)")
    document_metadata: dict = Field(..., description="Document metadata")
    page_count: int = Field(..., ge=1, description="Number of pages")


logger = get_logger("ocr_task")

BUCKET_NAME = os.environ['BUCKET_NAME']
JOBS_TABLE_NAME = os.environ['JOBS_TABLE_NAME']
ENV_ENDPOINT_URL = os.environ.get('AWS_ENDPOINT_URL')
AWS_REGION = os.environ.get('AWS_REGION', 'eu-central-1')

IS_LOCAL_DEV = os.environ.get('IS_LOCAL_DEV', 'false').lower() == 'true'
AWS_BRIDGE_BUCKET = os.environ.get('AWS_BRIDGE_BUCKET')
logger.info(f"IS_LOCAL_DEV={IS_LOCAL_DEV}, AWS_BRIDGE_BUCKET={AWS_BRIDGE_BUCKET}, AWS_REGION={AWS_REGION}")


@contextmanager
def temporary_aws_env(remove_endpoint: bool = False, remove_session_token: bool = False):
    """Temporarily removes AWS env vars, restores on exit.

    Args:
        remove_endpoint: Remove AWS_ENDPOINT_URL if True.
        remove_session_token: Remove AWS_SESSION_TOKEN if True.
    """
    saved_endpoint = os.environ.pop('AWS_ENDPOINT_URL', None) if remove_endpoint else None
    saved_token = os.environ.pop('AWS_SESSION_TOKEN', None) if remove_session_token else None

    try:
        yield
    finally:
        if saved_endpoint:
            os.environ['AWS_ENDPOINT_URL'] = saved_endpoint
        if saved_token:
            os.environ['AWS_SESSION_TOKEN'] = saved_token


@contextmanager
def bridge_document_lifecycle(job_id: str, source_bucket: str, source_key: str):
    """Manages bridge document lifecycle (upload + guaranteed cleanup)."""
    if not AWS_BRIDGE_BUCKET:
        logger.debug("No bridge needed", extra={"job_id": job_id})
        yield source_bucket, source_key
        return

    logger.info("Creating bridge document", extra={"job_id": job_id})
    bridge_bucket, bridge_key = _bridge_document_to_aws(
        job_id=job_id,
        source_bucket=source_bucket,
        source_key=source_key,
        bridge_bucket_name=AWS_BRIDGE_BUCKET,
        source_endpoint_url=ENV_ENDPOINT_URL or "http://localhost:4566"
    )

    try:
        yield bridge_bucket, bridge_key
    finally:
        _cleanup_bridge_document(
            AWS_BRIDGE_BUCKET, bridge_key, job_id, get_bridge_s3_client()
        )
        logger.info("Bridge cleanup completed", extra={"job_id": job_id})

def get_bridge_s3_client():
    """
    Create real AWS S3 client on demand, mirroring staged environment state:
    - Remove AWS_ENDPOINT_URL and AWS_SESSION_TOKEN at creation time
    - Use explicit real AWS credentials
    """
    if not IS_LOCAL_DEV:
        raise RuntimeError("Bridge S3 must only be used in local environment (IS_LOCAL_DEV=true).")
    if not AWS_BRIDGE_BUCKET:
        raise ValueError("AWS_BRIDGE_BUCKET must be set when IS_LOCAL_DEV=true")

    # Use real AWS credentials to access bridge bucket
    if 'REAL_AWS_ACCESS_KEY_ID' in os.environ:
        # Temporarily remove AWS_ENDPOINT_URL to force boto3 to use real AWS
        saved_endpoint = os.environ.pop('AWS_ENDPOINT_URL', None)
        try:
            s3_client = boto3.client(
                's3',
                region_name=AWS_REGION,
                aws_access_key_id=os.environ['REAL_AWS_ACCESS_KEY_ID'],
                aws_secret_access_key=os.environ['REAL_AWS_SECRET_ACCESS_KEY']
            )
        finally:
            if saved_endpoint:
                os.environ['AWS_ENDPOINT_URL'] = saved_endpoint
        return s3_client
    else:
        raise ValueError("REAL_AWS_ACCESS_KEY_ID not found in environment")



def lambda_handler(event, context) -> dict[str, Any]:
    """Lambda handler for OCR task.

    Args:
        event: Step Functions input with jobId, fileUrl, schema.
        context: Lambda context object.

    Returns:
        OCRResult dictionary with metadata and S3 reference (no raw_text).
    """
    job_id = event['jobId']
    file_url = event['fileUrl']

    s3_service = S3Service(endpoint_url=ENV_ENDPOINT_URL)

    logger.info("Starting OCR task", extra={"job_id": job_id})


    parsed_url = urlparse(file_url)
    source_bucket = parsed_url.netloc
    source_key = parsed_url.path.lstrip('/')
    try:
        logger.info(f"Processing document: s3://{source_bucket}/{source_key}", extra={"job_id": job_id})

        start_time = time.time()

        analysis_result = _process_document_with_textract(
            region=AWS_REGION,
            source_bucket=source_bucket,
            source_key=source_key,
            job_id=job_id
        )

        logger.info(
            f"Extracted markdown ({len(analysis_result.data)} chars)",
            extra={"job_id": job_id}
        )

        confidence_scores = [
            block['Confidence']
            for block in analysis_result.blocks
            if block.get('BlockType') == 'LINE' and 'Confidence' in block
        ]

        average_confidence = (
            sum(confidence_scores) / len(confidence_scores)
            if confidence_scores else 0.0
        )

        ocr_processing_time = time.time() - start_time

        s3_key = f"ocr-results/{job_id}/textract-raw.json"
        ocr_data = {
            'JobStatus': 'SUCCEEDED',
            'Blocks': analysis_result.blocks,
            'DocumentMetadata': analysis_result.document_metadata,
            'data': analysis_result.data
        }

        s3_service.upload(
            bucket=BUCKET_NAME,
            key=s3_key,
            content=json.dumps(ocr_data)
        )

        logger.info(f"Saved OCR results to S3: {s3_key}", extra={"job_id": job_id})

        # Construct OCRResult contract (without raw_text)
        ocr_result = OCRResult(
            job_id=job_id,
            confidence=average_confidence,
            s3_raw_result_key=s3_key,
            ocr_processing_time_seconds=ocr_processing_time,
            page_count=analysis_result.page_count if analysis_result.page_count > 0 else None
        )

        logger.info(
            f"OCR completed - confidence: {average_confidence:.2f}%, pages: {analysis_result.page_count}",
            extra={"job_id": job_id}
        )

        return ocr_result.model_dump()

    except ClientError as e:
        error_code = e.response['Error']['Code']
        logger.error(
            f"Textract ClientError: {error_code} - {str(e)}",
            extra={"job_id": job_id},
            exc_info=True
        )
        raise

    except Exception as e:
        logger.error(
            f"Unexpected error in OCR task: {str(e)}",
            extra={"job_id": job_id},
            exc_info=True
        )
        raise


def _convert_textract_to_markdown(blocks: list[dict]) -> str:
    """Convert Textract blocks to simple markdown format.

    Args:
        blocks: Textract response blocks.

    Returns:
        Markdown formatted text.
    """
    lines = []
    for block in blocks:
        if block['BlockType'] == 'LINE':
            lines.append(block.get('Text', ''))
    return '\n'.join(lines)


def _process_document_with_textract(
    region: str,
    source_bucket: str,
    source_key: str,
    job_id: str
) -> TextractAnalysisResult:
    """Processes document with Textract, managing bridge automatically.

    Extracts all data BEFORE cleanup to avoid race condition.

    Args:
        region: AWS region for Textract.
        source_bucket: S3 bucket of source document.
        source_key: S3 key of source document.
        job_id: Job ID for logging.

    Returns:
        TextractAnalysisResult: Structured OCR data (eagerly loaded).
    """
    # Use boto3 directly when IS_LOCAL_DEV=true (no textractor layer needed)
    if IS_LOCAL_DEV:
        logger.info("Using boto3 Textract client (IS_LOCAL_DEV=true)", extra={"job_id": job_id})

        with bridge_document_lifecycle(job_id, source_bucket, source_key) as (bucket, key):
            # Create Textract client with real AWS credentials
            if 'REAL_AWS_ACCESS_KEY_ID' in os.environ:
                # Temporarily remove AWS_ENDPOINT_URL to force boto3 to use real AWS
                saved_endpoint = os.environ.pop('AWS_ENDPOINT_URL', None)
                try:
                    textract_client = boto3.client(
                        'textract',
                        region_name=region,
                        aws_access_key_id=os.environ['REAL_AWS_ACCESS_KEY_ID'],
                        aws_secret_access_key=os.environ['REAL_AWS_SECRET_ACCESS_KEY']
                    )
                finally:
                    if saved_endpoint:
                        os.environ['AWS_ENDPOINT_URL'] = saved_endpoint
            else:
                textract_client = boto3.client('textract', region_name=region)

            logger.info(
                f"Starting Textract analysis on s3://{bucket}/{key}",
                extra={"job_id": job_id}
            )

            # Start document analysis with async job
            response = textract_client.start_document_analysis(
                DocumentLocation={
                    'S3Object': {
                        'Bucket': bucket,
                        'Name': key
                    }
                },
                FeatureTypes=['FORMS', 'TABLES', 'LAYOUT', 'SIGNATURES']
            )

            job_id_textract = response['JobId']
            logger.info(f"Textract job started: {job_id_textract}", extra={"job_id": job_id})

            # Poll for completion
            max_attempts = 60
            attempt = 0
            while attempt < max_attempts:
                time.sleep(5)
                result = textract_client.get_document_analysis(JobId=job_id_textract)
                status = result['JobStatus']

                logger.debug(f"Textract job status: {status}", extra={"job_id": job_id})

                if status == 'SUCCEEDED':
                    break
                elif status == 'FAILED':
                    raise RuntimeError(f"Textract job failed: {result.get('StatusMessage')}")

                attempt += 1

            if status != 'SUCCEEDED':
                raise TimeoutError(f"Textract job timed out after {max_attempts * 5} seconds")

            # Collect all blocks (handle pagination)
            all_blocks = result.get('Blocks', [])
            next_token = result.get('NextToken')

            while next_token:
                result = textract_client.get_document_analysis(
                    JobId=job_id_textract,
                    NextToken=next_token
                )
                all_blocks.extend(result.get('Blocks', []))
                next_token = result.get('NextToken')

            # Count pages
            page_count = len([b for b in all_blocks if b['BlockType'] == 'PAGE'])

            logger.info(
                f"Textract completed: {page_count} pages, {len(all_blocks)} blocks",
                extra={"job_id": job_id}
            )

            # Convert to markdown
            data = _convert_textract_to_markdown(all_blocks)
            metadata = result.get('DocumentMetadata', {})

        # Cleanup happens here (exiting context manager)

        return TextractAnalysisResult(
            data=data,
            blocks=all_blocks,
            document_metadata=metadata,
            page_count=page_count
        )

    else:
        # Production: Use textractor library (requires Lambda layer)
        logger.info("Using Textractor library (IS_LOCAL_DEV=false)", extra={"job_id": job_id})
        from textractor import Textractor
        from textractor.data.constants import TextractFeatures

        with bridge_document_lifecycle(job_id, source_bucket, source_key) as (bucket, key):
            context = temporary_aws_env(
                remove_endpoint=bool(AWS_BRIDGE_BUCKET),
                remove_session_token=False
            )

            with context:
                extractor = Textractor(region_name=region)
                logger.info(
                    f"Starting Textract analysis on s3://{bucket}/{key}",
                    extra={"job_id": job_id}
                )

                document = extractor.start_document_analysis(
                    file_source=f"s3://{bucket}/{key}",
                    save_image=False,
                    features=[
                        TextractFeatures.FORMS,
                        TextractFeatures.LAYOUT,      # Better document structure for markdown
                        TextractFeatures.SIGNATURES    # Signature detection
                    ]
                )

            # Extract all data BEFORE cleanup (inside context manager)
            logger.debug("Extracting Textract data", extra={"job_id": job_id})
            data = document.to_markdown()
            blocks = document.response.get('Blocks', [])
            metadata = document.response.get('DocumentMetadata', {})
            page_count = len(document.pages)

            logger.info(
                f"Textract completed: {page_count} pages, {len(blocks)} blocks",
                extra={"job_id": job_id}
            )

        # Cleanup happens here (exiting context manager)

        return TextractAnalysisResult(
            data=data,
            blocks=blocks,
            document_metadata=metadata,
            page_count=page_count
        )


def _bridge_document_to_aws(
    job_id: str,
    source_bucket: str,
    source_key: str,
    bridge_bucket_name: str,
    source_endpoint_url: str
) -> tuple[str, str]:
    """Bridge document from source S3 to real AWS S3 for Textract access.

    Args:
        job_id: Job ID for tracking.
        source_bucket: Source S3 bucket name.
        source_key: Source S3 object key.
        bridge_bucket_name: AWS S3 bridge bucket name.
        source_endpoint_url: Source S3 endpoint URL (e.g., LocalStack).

    Returns:
        tuple[str, str]: (bridge_bucket, bridge_key) for AWS S3.

    Raises:
        ClientError: If S3 operations fail.
        ValueError: If bucket is not accessible.
    """
    logger.info(
        "Bridging document from Source to AWS",
        extra={"job_id": job_id, "source_key": source_key}
    )

    logger.debug("Downloading document from Source S3", extra={"job_id": job_id, "source_bucket": source_bucket, "source_key": source_key})



    # Download from LocalStack S3 (using LocalStack endpoint)
    source_s3_client = boto3.client('s3', endpoint_url=source_endpoint_url)
    response = source_s3_client.get_object(Bucket=source_bucket, Key=source_key)
    document_bytes = response['Body'].read()

    # Generate bridge key with job_id prefix for isolation
    bridge_key = f"bridge/{job_id}/{source_key}"

    bridge_s3_client = get_bridge_s3_client()

    logger.info("Uploading to AWS S3: Bucket={bridge_bucket_name}, Key={bridge_key}")
    logger.debug("Uploading document to AWS S3", extra={"job_id": job_id, "bridge_bucket": bridge_bucket_name, "bridge_key": bridge_key})



    # Verify bridge bucket is accessible before uploading
    try:
        # Do not log credentials
        bridge_s3_client.head_bucket(Bucket=bridge_bucket_name)
        logger.debug("Bridge bucket is accessible", extra={"job_id": job_id, "bridge_bucket": bridge_bucket_name})
    except ClientError as e:
        error_code = e.response.get('Error', {}).get('Code', 'Unknown')
        logger.error(
            f"Bridge bucket is not accessible: {error_code}",
            extra={"job_id": job_id, "bridge_bucket": bridge_bucket_name, "error": str(e)}
        )
        raise ValueError(f"AWS bridge bucket '{bridge_bucket_name}' is not accessible: {error_code}") from e

    logger.debug(f"Uploading to real AWS S3 bridge bucket {bridge_bucket_name} with key {bridge_key}", extra={"job_id": job_id, "bridge_bucket": bridge_bucket_name, "bridge_key": bridge_key})
    bridge_s3_client.put_object(
        Bucket=bridge_bucket_name,
        Key=bridge_key,
        Body=document_bytes,
        ContentType=response.get('ContentType', 'application/octet-stream')
    )

    logger.info(
        "Document bridged to AWS S3",
        extra={"job_id": job_id, "bridge_bucket": bridge_bucket_name, "bridge_key": bridge_key}
    )

    return bridge_bucket_name, bridge_key


def _cleanup_bridge_document(bridge_bucket: str, bridge_key: str, job_id: str, bridge_s3_client=None) -> None:
    """Clean up bridge document from AWS S3.

    Args:
        bridge_bucket: AWS S3 bridge bucket name.
        bridge_key: AWS S3 object key.
        job_id: Job ID for tracking.
        bridge_s3_client: The boto3 S3 client for the bridge bucket.
    """
    if bridge_s3_client is None:
        bridge_s3_client = get_bridge_s3_client()

    try:
        bridge_s3_client.delete_object(Bucket=bridge_bucket, Key=bridge_key)
        logger.info(
            "Cleaned up bridge document",
            extra={"job_id": job_id, "bridge_key": bridge_key}
        )
    except ClientError as e:
        # Log but don't fail the Lambda if cleanup fails
        logger.warning(
            f"Failed to clean up bridge document: {str(e)}",
            extra={"job_id": job_id, "bridge_key": bridge_key}
        )
