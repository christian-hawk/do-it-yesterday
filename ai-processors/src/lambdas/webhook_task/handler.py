"""Webhook Task Lambda - Delivers webhook notifications via HTTP POST.

Handles webhook delivery for both COMPLETED and FAILED job statuses.
Implements retry logic and updates DynamoDB with delivery status.
"""

import os
import time
import boto3
import requests
from requests.exceptions import Timeout, RequestException
from typing import Dict, Any, Optional

from src.shared.utils import get_logger, get_current_timestamp

# Initialize logger
logger = get_logger("webhook_task")

# Environment variables
JOBS_TABLE_NAME = os.environ['JOBS_TABLE_NAME']
ENDPOINT_URL = os.environ.get('AWS_ENDPOINT_URL')

# Initialize DynamoDB client (using client instead of resource for granular control)
dynamodb_client = boto3.client('dynamodb', endpoint_url=ENDPOINT_URL)

# Constants
MAX_RETRIES = 3
RETRY_DELAY_SECONDS = 5
REQUEST_TIMEOUT_SECONDS = 30
USER_AGENT = "OCR-LLM-Pipeline-Webhook/1.0"


def lambda_handler(event: Dict[str, Any], context: Any) -> Dict[str, Any]:
    """Lambda handler for webhook delivery.

    Args:
        event: Step Functions input containing:
            - jobId (str): Job identifier
            - callbackUrl (str): Webhook URL
            - status (str): "COMPLETED", "FAILED", or "REJECTED"
            - For COMPLETED: resultUrl, confidence, ocrProcessingTimeSeconds,
              llmProcessingTimeSeconds, llmTokenUsage, validationResult
            - For FAILED: errorMessage
            - For REJECTED: rejectionReason
        context: Lambda context object.

    Returns:
        Dict with:
            - jobId: Job identifier
            - webhookDelivered: True/False
            - webhookError: Error message (if failed)
    """
    job_id = event['jobId']
    callback_url = event['callbackUrl']
    status = event['status']

    logger.info(
        f"Starting webhook delivery for {status} job",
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
            f"Webhook delivered successfully",
            extra={"job_id": job_id}
        )
    else:
        logger.warning(
            f"Webhook delivery failed: {delivery_error}",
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
    status = event['status']
    timestamp = get_current_timestamp()

    payload = {
        "jobId": job_id,
        "status": status,
        "timestamp": timestamp
    }

    if status == "COMPLETED":
        # Add success fields
        payload["resultUrl"] = event.get('resultUrl')
        payload["confidence"] = event.get('confidence')
        payload["ocrProcessingTimeSeconds"] = event.get('ocrProcessingTimeSeconds')
        payload["llmProcessingTimeSeconds"] = event.get('llmProcessingTimeSeconds')
        payload["llmTokenUsage"] = event.get('llmTokenUsage')
        payload["validationResult"] = event.get('validationResult')
        payload["docTypeValidation"] = event.get('docTypeValidation')

    elif status == "FAILED":
        # Add failure fields
        payload["errorMessage"] = event.get('errorMessage')

    elif status == "REJECTED":
        # Add rejection fields
        payload["rejectionReason"] = event.get('rejectionReason')

    return payload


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

    error_msg = "Unknown error"

    for attempt in range(1, MAX_RETRIES + 1):
        try:
            logger.info(
                f"Webhook delivery attempt {attempt}/{MAX_RETRIES}",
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

            # Accept any 2xx status as success
            if 200 <= response.status_code < 300:
                logger.info(
                    f"Webhook delivered successfully with status code {response.status_code}",
                    extra={
                        "job_id": job_id,
                        "callback_url": callback_url,
                        "status_code": response.status_code,
                        "attempt": attempt
                    }
                )
                return True, None

            # Non-2xx response
            error_msg = f"HTTP {response.status_code}: {response.text[:200]}"
            logger.warning(
                f"Webhook delivery received non-2xx response",
                extra={
                    "job_id": job_id,
                    "callback_url": callback_url,
                    "status_code": response.status_code,
                    "attempt": attempt
                }
            )

            # Retry on 5xx errors, fail immediately on 4xx
            if 400 <= response.status_code < 500:
                logger.warning(
                    f"Webhook delivery failed with client error (will not retry)",
                    extra={
                        "job_id": job_id,
                        "status_code": response.status_code
                    }
                )
                return False, error_msg

        except Timeout:
            error_msg = f"Request timeout after {REQUEST_TIMEOUT_SECONDS}s"
            logger.warning(
                f"Webhook delivery timeout on attempt {attempt}",
                extra={
                    "job_id": job_id,
                    "callback_url": callback_url,
                    "attempt": attempt
                }
            )

        except RequestException as e:
            error_msg = f"Request exception: {str(e)}"
            logger.warning(
                f"Webhook delivery exception on attempt {attempt}: {str(e)}",
                extra={
                    "job_id": job_id,
                    "callback_url": callback_url,
                    "attempt": attempt
                }
            )

        except Exception as e:
            error_msg = f"Unexpected error: {str(e)}"
            logger.warning(
                f"Unexpected error during webhook delivery on attempt {attempt}: {str(e)}",
                extra={
                    "job_id": job_id,
                    "callback_url": callback_url,
                    "attempt": attempt
                }
            )

        # Wait before retry (except on last attempt)
        if attempt < MAX_RETRIES:
            logger.info(
                f"Waiting {RETRY_DELAY_SECONDS}s before retry",
                extra={
                    "job_id": job_id,
                    "attempt": attempt
                }
            )
            time.sleep(RETRY_DELAY_SECONDS)

    # All retries exhausted
    logger.warning(
        f"Webhook delivery failed after {MAX_RETRIES} attempts",
        extra={
            "job_id": job_id,
            "callback_url": callback_url
        }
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
            update_expression = "SET webhookDelivered = :delivered, webhookDeliveredAt = :timestamp, updatedAt = :updatedAt"
            expression_attribute_values = {
                ":delivered": {"BOOL": True},
                ":timestamp": {"S": timestamp},
                ":updatedAt": {"S": timestamp}
            }
        else:
            update_expression = "SET webhookDelivered = :delivered, updatedAt = :updatedAt"
            expression_attribute_values = {
                ":delivered": {"BOOL": False},
                ":updatedAt": {"S": get_current_timestamp()}
            }

        dynamodb_client.update_item(
            TableName=JOBS_TABLE_NAME,
            Key={"jobId": {"S": job_id}},
            UpdateExpression=update_expression,
            ExpressionAttributeValues=expression_attribute_values
        )

        logger.info(
            f"DynamoDB updated with webhook delivery status: {delivered}",
            extra={"job_id": job_id}
        )

    except Exception as e:
        # Log error but don't fail the Lambda - webhook delivery status is metadata
        logger.error(
            f"Failed to update DynamoDB with webhook status: {str(e)}",
            extra={"job_id": job_id},
            exc_info=True
        )
