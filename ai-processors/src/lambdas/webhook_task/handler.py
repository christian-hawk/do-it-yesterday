"""Webhook Task Lambda - Delivers webhook notifications via HTTP POST.

Handles webhook delivery for both COMPLETED and FAILED job statuses.
Implements retry logic and updates DynamoDB with delivery status.
"""

import os
import time
from typing import Dict, Any, Optional

import boto3
import requests
from botocore.exceptions import ClientError
from requests.exceptions import Timeout, RequestException

from src.shared.utils import get_logger, get_current_timestamp

# Initialize logger
logger = get_logger("webhook_task")

# Environment variables
JOBS_TABLE_NAME = os.environ['JOBS_TABLE_NAME']
BUCKET_NAME = os.environ['BUCKET_NAME']
ENDPOINT_URL = os.environ.get('AWS_ENDPOINT_URL')

# Initialize DynamoDB client (using client instead of resource for granular control)
dynamodb_client = boto3.client('dynamodb', endpoint_url=ENDPOINT_URL)

# Constants
MAX_RETRIES = 3
RETRY_DELAY_SECONDS = 5
REQUEST_TIMEOUT_SECONDS = 30
USER_AGENT = "OCR-LLM-Pipeline-Webhook/1.0"


def lambda_handler(event: Dict[str, Any], _context: Any) -> Dict[str, Any]:
    """Lambda handler for webhook delivery.

    Args:
        event: Step Functions input containing:
            - jobId (str): Job identifier
            - callbackUrl (str): Webhook URL
            - status (str): "COMPLETED" or "FAILED"
            - For COMPLETED: resultUrl, confidence, ocrProcessingTimeSeconds,
              llmProcessingTimeSeconds, llmTokenUsage, validationResult
            - For FAILED: errorMessage
        context: Lambda context object.

    Returns:
        Dict with:
            - jobId: Job identifier
            - webhookDelivered: True/False
            - webhookError: Error message (if failed)
    """
    job_id = event['jobId']
    callback_url = event['callbackUrl']

    logger.info(
        "Starting webhook delivery for job",
        extra={"job_id": job_id}
    )

    # Build webhook payload
    payload = build_webhook_payload(event)

    # Attempt webhook delivery with retries
    delivery_success, delivery_error = deliver_webhook(
        callback_url=callback_url,
        payload=payload,
        job_id=job_id
    )

    # Update DynamoDB with delivery status
    update_webhook_status(
        job_id=job_id,
        delivered=delivery_success,
        timestamp=get_current_timestamp() if delivery_success else None
    )

    # Build response
    response = {
        "jobId": job_id,
        "webhookDelivered": delivery_success
    }

    if not delivery_success and delivery_error:
        response["webhookError"] = delivery_error

    if delivery_success:
        logger.info(
            "Webhook delivered successfully",
            extra={"job_id": job_id}
        )
    else:
        logger.warning(
            "Webhook delivery failed: %s",
            delivery_error,
            extra={"job_id": job_id}
        )

    return response


def build_webhook_payload(event: Dict[str, Any]) -> Dict[str, Any]:
    """Build webhook payload from event data.

    Args:
        event: Step Functions event.

    Returns:
        Webhook payload dict with jobId, status, timestamp, and status-specific fields.
    """
    job_id = event['jobId']
    status = event.get('status')
    timestamp = get_current_timestamp()

    if status == "FAILED":
        return {
            "jobId": job_id,
            "status": status,
            "timestamp": timestamp,
            "errorMessage": event['errorMessage']
        }

    # SUCCESS path - extract from complete event structure
    status = "COMPLETED"
    llm_result = event['llmResult']
    file_type_detection = event['fileTypeDetection']
    file_input_type = file_type_detection['inputType']

    # Build resultUrl from S3 key
    result_url = f"s3://{BUCKET_NAME}/{llm_result['s3_result_key']}"

    payload = {
        "jobId": job_id,
        "status": status,
        "timestamp": timestamp,
        "inputType": file_input_type,
        "resultUrl": result_url,
        "llmProcessingTimeSeconds": llm_result['llm_processing_time_seconds'],
        "llmTokenUsage": llm_result['token_usage'],
        "validationResult": llm_result['validation_result']
    }

    # Add docTypeValidation if present (PDF / JPEG only)
    if 'docTypeValidation' in event:
        payload['docTypeValidation'] = event['docTypeValidation']

    # Add OCR fields if ocrResult exists (PDF / JPEG only)
    if 'ocrResult' in event:
        ocr_result = event['ocrResult']
        payload['confidence'] = ocr_result['confidence']
        payload['ocrProcessingTimeSeconds'] = ocr_result['ocr_processing_time_seconds']

    return payload


def should_retry(status_code: int) -> bool:
    """Determine if webhook should retry based on HTTP status code.

    Args:
        status_code: HTTP status code from response.

    Returns:
        True if should retry (5xx errors), False if should not retry (4xx errors).
    """
    # Retry on 5xx errors, fail immediately on 4xx
    return status_code >= 500


def handle_http_response(
    response: requests.Response,
    job_id: str,
    callback_url: str,
    attempt: int
) -> tuple[bool, Optional[str], bool]:
    """Handle HTTP response from webhook delivery attempt.

    Args:
        response: HTTP response object.
        job_id: Job identifier for logging.
        callback_url: Webhook URL for logging.
        attempt: Current attempt number.

    Returns:
        Tuple of (success: bool, error_msg: Optional[str], should_retry: bool)
    """
    # Accept any 2xx status as success
    if 200 <= response.status_code < 300:
        logger.info(
            "Webhook delivered successfully with status code %s",
            response.status_code,
            extra={
                "job_id": job_id,
                "callback_url": callback_url,
                "status_code": response.status_code,
                "attempt": attempt
            }
        )
        return True, None, False

    # Non-2xx response
    error_msg = f"HTTP {response.status_code}: {response.text[:200]}"
    logger.warning(
        "Webhook delivery received non-2xx response",
        extra={
            "job_id": job_id,
            "callback_url": callback_url,
            "status_code": response.status_code,
            "attempt": attempt
        }
    )

    # Determine if should retry based on status code
    retry = should_retry(response.status_code)

    if not retry:
        logger.warning(
            "Webhook delivery failed with client error (will not retry)",
            extra={
                "job_id": job_id,
                "status_code": response.status_code
            }
        )

    return False, error_msg, retry


def handle_request_exception(
    exception: Exception,
    job_id: str,
    callback_url: str,
    attempt: int
) -> tuple[bool, Optional[str], bool]:
    """Handle exception during webhook delivery attempt.

    Args:
        exception: Exception raised during request.
        job_id: Job identifier for logging.
        callback_url: Webhook URL for logging.
        attempt: Current attempt number.

    Returns:
        Tuple of (success: bool, error_msg: Optional[str], should_retry: bool)
    """
    if isinstance(exception, Timeout):
        error_msg = f"Request timeout after {REQUEST_TIMEOUT_SECONDS}s"
        logger.warning(
            "Webhook delivery timeout on attempt %s",
            attempt,
            extra={
                "job_id": job_id,
                "callback_url": callback_url,
                "attempt": attempt
            }
        )
        return False, error_msg, True

    if isinstance(exception, RequestException):
        error_msg = f"Request exception: {str(exception)}"
        logger.warning(
            "Webhook delivery exception on attempt %s: %s",
            attempt,
            str(exception),
            extra={
                "job_id": job_id,
                "callback_url": callback_url,
                "attempt": attempt
            }
        )
        return False, error_msg, True

    # pylint: disable=broad-exception-caught
    # Catching generic Exception is necessary here to handle any unexpected
    # errors during webhook delivery and ensure Lambda doesn't fail
    error_msg = f"Unexpected error: {str(exception)}"
    logger.warning(
        "Unexpected error during webhook delivery on attempt %s: %s",
        attempt,
        str(exception),
        extra={
            "job_id": job_id,
            "callback_url": callback_url,
            "attempt": attempt
        }
    )
    return False, error_msg, True


def attempt_webhook_delivery(
    callback_url: str,
    payload: Dict[str, Any],
    headers: Dict[str, str],
    job_id: str,
    attempt: int
) -> tuple[bool, Optional[str], bool]:
    """Attempt a single webhook delivery.

    Args:
        callback_url: Target webhook URL.
        payload: JSON payload to send.
        headers: HTTP headers to use.
        job_id: Job identifier for logging.
        attempt: Current attempt number.

    Returns:
        Tuple of (success: bool, error_message: Optional[str], should_retry: bool)
    """
    try:
        logger.info(
            "Webhook delivery attempt %s/%s",
            attempt,
            MAX_RETRIES,
            extra={
                "job_id": job_id,
                "callback_url": callback_url,
                "attempt": attempt
            }
        )

        response = requests.post(
            callback_url,
            json=payload,
            headers=headers,
            timeout=REQUEST_TIMEOUT_SECONDS
        )

        return handle_http_response(response, job_id, callback_url, attempt)

    except (Timeout, RequestException) as e:
        return handle_request_exception(e, job_id, callback_url, attempt)

    # pylint: disable=broad-exception-caught
    # Catching generic Exception is necessary here to handle any unexpected
    # errors during webhook delivery and ensure Lambda doesn't fail
    except Exception as e:  # noqa: BLE001
        return handle_request_exception(e, job_id, callback_url, attempt)


def deliver_webhook(
    callback_url: str,
    payload: Dict[str, Any],
    job_id: str
) -> tuple[bool, Optional[str]]:
    """Deliver webhook with retry logic.

    Args:
        callback_url: Target webhook URL.
        payload: JSON payload to send.
        job_id: Job identifier for logging.

    Returns:
        Tuple of (success: bool, error_message: Optional[str])
    """
    headers = {
        "Content-Type": "application/json",
        "User-Agent": USER_AGENT
    }

    for attempt in range(1, MAX_RETRIES + 1):
        success, error_msg, retry = attempt_webhook_delivery(
            callback_url, payload, headers, job_id, attempt
        )

        if success:
            return True, None

        if not retry:
            return False, error_msg

        if attempt < MAX_RETRIES:
            logger.info(
                "Waiting %ss before retry",
                RETRY_DELAY_SECONDS,
                extra={"job_id": job_id, "attempt": attempt}
            )
            time.sleep(RETRY_DELAY_SECONDS)

    logger.warning(
        "Webhook delivery failed after %s attempts",
        MAX_RETRIES,
        extra={"job_id": job_id, "callback_url": callback_url}
    )

    return False, error_msg


def update_webhook_status(
    job_id: str,
    delivered: bool,
    timestamp: Optional[str]
) -> None:
    """Update DynamoDB with webhook delivery status.

    Args:
        job_id: Job identifier.
        delivered: Whether webhook was successfully delivered.
        timestamp: ISO 8601 timestamp of delivery (if successful).
    """
    try:
        # Build update expression based on delivery status
        if delivered and timestamp:
            update_expression = (
                "SET webhookDelivered = :delivered, "
                "webhookDeliveredAt = :timestamp, "
                "updatedAt = :updatedAt"
            )
            expression_attribute_values = {
                ":delivered": {"BOOL": True},
                ":timestamp": {"S": timestamp},
                ":updatedAt": {"S": timestamp}
            }
        else:
            update_expression = (
                "SET webhookDelivered = :delivered, "
                "updatedAt = :updatedAt"
            )
            expression_attribute_values = {
                ":delivered": {"BOOL": False},
                ":updatedAt": {"S": get_current_timestamp()}
            }
        logger.info(
            "Updating DynamoDB with webhook delivery status: %s...",
            delivered,
            extra={"job_id": job_id}
        )

        dynamodb_client.update_item(
            TableName=JOBS_TABLE_NAME,
            Key={"jobId": {"S": job_id}},
            UpdateExpression=update_expression,
            ExpressionAttributeValues=expression_attribute_values
        )

        logger.info(
            "DynamoDB updated with webhook delivery status: %s",
            delivered,
            extra={"job_id": job_id}
        )

    except ClientError as e:
        # Log error but don't fail the Lambda - webhook delivery status is metadata
        logger.error(
            "Failed to update DynamoDB with webhook status: %s",
            str(e),
            extra={"job_id": job_id},
            exc_info=True
        )
