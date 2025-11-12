"""Persistence Task Lambda - Final workflow step for success and failure paths.

Updates DynamoDB with final job status, metrics, and results.
"""

import os
from decimal import Decimal
from botocore.exceptions import ClientError

from src.shared.models import JobStatus
from src.shared.services import DynamoDBService
from src.shared.utils import get_logger, get_current_timestamp

# Initialize logger
logger = get_logger("persistence_task")

# Initialize services
BUCKET_NAME = os.environ['BUCKET_NAME']
JOBS_TABLE_NAME = os.environ['JOBS_TABLE_NAME']
ENDPOINT_URL = os.environ.get('AWS_ENDPOINT_URL')

dynamodb_service = DynamoDBService(table_name=JOBS_TABLE_NAME, endpoint_url=ENDPOINT_URL)


def lambda_handler(event, context):
    """Lambda handler for persistence task.

    Handles TWO scenarios:
    - SUCCESS: Receives jobId, ocrResult, llmResult
    - FAILURE: Receives jobId, workflowStatus='FAILED', error
    - REJECTED: Receives jobId, workflowStatus='REJECTED', rejectionReason

    Args:
        event: Step Functions input.
        context: Lambda context object.

    Returns:
        Simple response dict with jobId and status.
    """
    job_id = event['jobId']

    # Check workflow status to determine path
    workflow_status = event.get('workflowStatus')

    if workflow_status == 'FAILED':
        return handle_failure(event, job_id)
    elif workflow_status == 'REJECTED':
        return handle_rejected(event, job_id)
    else:
        return handle_success(event, job_id)


def handle_success(event, job_id):
    """Handle success path - update DynamoDB with all metrics.

    Args:
        event: Step Functions event with ocrResult and llmResult.
        job_id: Job identifier.

    Returns:
        Response dict with jobId and status.
    """
    logger.info(f"Persisting successful job", extra={"job_id": job_id})

    try:
        ocr_result = event['ocrResult']
        confidence = ocr_result['confidence']
        ocr_processing_time = ocr_result['ocr_processing_time_seconds']

        llm_result = event['llmResult']
        result_s3_key = llm_result['s3_result_key']
        llm_processing_time = llm_result['llm_processing_time_seconds']
        token_usage = llm_result['token_usage']

        validation_result = event.get('validationResult')
        doc_type_validation = event.get('docTypeValidation')

        # Format S3 result URL
        result_url = f"s3://{BUCKET_NAME}/{result_s3_key}"

        updated_at = get_current_timestamp()

        updates = {
            'status': JobStatus.COMPLETED,
            'confidence': Decimal(str(confidence)),
            'result_url': result_url,
            'updated_at': updated_at,
            'ocr_processing_time_seconds': Decimal(str(ocr_processing_time)),
            'llm_processing_time_seconds': Decimal(str(llm_processing_time)),
            'llm_token_usage': token_usage,
            'validation_result': validation_result
        }

        # Add doc_type_validation if present (snake_case for DynamoDB service)
        if doc_type_validation is not None:
            updates['doc_type_validation'] = doc_type_validation

        logger.info(
            f"Persisting job completion - confidence: {confidence:.2f}%, "
            f"OCR: {ocr_processing_time:.2f}s, LLM: {llm_processing_time:.2f}s",
            extra={"job_id": job_id}
        )

        dynamodb_service.update_job(job_id, updates)

        logger.info(
            f"Job completed successfully - confidence: {confidence:.2f}%, "
            f"OCR: {ocr_processing_time:.2f}s, LLM: {llm_processing_time:.2f}s, "
            f"tokens: {token_usage['prompt_tokens']} + {token_usage['completion_tokens']}",
            extra={"job_id": job_id}
        )

        response = {
            "jobId": job_id,
            "status": "COMPLETED",
            "resultUrl": result_url,
            "message": "Job persisted successfully"
        }

        # Add docTypeValidation to response if present (camelCase for API)
        if doc_type_validation is not None:
            response["docTypeValidation"] = doc_type_validation

        logger.info(
            f"Returning response to Step Functions: {response}",
            extra={"job_id": job_id}
        )

        return response

    except ClientError as e:
        logger.error(
            f"DynamoDB error persisting job: {str(e)}",
            extra={"job_id": job_id},
            exc_info=True
        )
        raise

    except Exception as e:
        logger.error(
            f"Unexpected error persisting job: {str(e)}",
            extra={"job_id": job_id},
            exc_info=True
        )
        raise


def handle_failure(event, job_id):
    """Handle failure path - update DynamoDB with error details.

    Args:
        event: Step Functions event with error object.
        job_id: Job identifier.

    Returns:
        Response dict with jobId and status.
    """
    logger.info(f"Persisting failed job", extra={"job_id": job_id})

    try:
        error = event.get('error', {})
        error_type = error.get('Error', 'Unknown')
        error_cause = error.get('Cause', 'No details')

        updated_at = get_current_timestamp()

        updates = {
            'status': JobStatus.FAILED,
            'error_message': f"{error_type}: {error_cause}",
            'updated_at': updated_at
        }

        dynamodb_service.update_job(job_id, updates)

        logger.error(
            f"Job marked as failed - error: {error_type}: {error_cause}",
            extra={"job_id": job_id}
        )

        return {
            "jobId": job_id,
            "status": "FAILED",
            "errorMessage": f"{error_type}: {error_cause}",
            "message": "Job marked as failed"
        }

    except Exception as e:
        logger.error(
            f"Error persisting failure (will proceed to Fail state): {str(e)}",
            extra={"job_id": job_id},
            exc_info=True
        )
        # Re-raise to let Step Functions handle it
        raise


def handle_rejected(event, job_id):
    """Handle rejection path - update DynamoDB with rejection details.

    Args:
        event: Step Functions event with rejectionReason.
        job_id: Job identifier.

    Returns:
        Response dict with jobId, status, and rejectionReason.
    """
    logger.info(f"Persisting rejected job", extra={"job_id": job_id})

    try:
        rejection_reason = event.get('rejectionReason', 'Unknown rejection reason')

        updated_at = get_current_timestamp()

        updates = {
            'status': JobStatus.REJECTED,
            'rejection_reason': rejection_reason,
            'updated_at': updated_at
        }

        dynamodb_service.update_job(job_id, updates)

        logger.warning(
            f"Job marked as rejected - reason: {rejection_reason}",
            extra={"job_id": job_id}
        )

        return {
            "jobId": job_id,
            "status": "REJECTED",
            "rejectionReason": rejection_reason,
            "message": "Job marked as rejected"
        }

    except Exception as e:
        logger.error(
            f"Error persisting rejection (will proceed to Fail state): {str(e)}",
            extra={"job_id": job_id},
            exc_info=True
        )
        raise
