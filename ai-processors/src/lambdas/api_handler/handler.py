"""API Handler Lambda - Ingestion Module.

Entry point for API Gateway requests to create and retrieve jobs.
"""

import json
import os
import boto3
from uuid import uuid4
from botocore.exceptions import ClientError
from pydantic import ValidationError

from src.shared.models import CreateJobRequest, ErrorResponse
from src.shared.utils import get_logger, generate_schema_checksum, get_current_timestamp

# Initialize logger
logger = get_logger("api_handler")

# Initialize boto3 clients at module level (connection reuse across invocations)
ENDPOINT_URL = os.environ.get("AWS_ENDPOINT_URL")
dynamodb_client = boto3.client('dynamodb', endpoint_url=ENDPOINT_URL)
stepfunctions_client = boto3.client('stepfunctions', endpoint_url=ENDPOINT_URL)

# Environment variables
JOBS_TABLE_NAME = os.environ["JOBS_TABLE_NAME"]
STATE_MACHINE_ARN = os.environ["STATE_MACHINE_ARN"]


def lambda_handler(event, context):

    http = event["requestContext"]["http"]
    http_method = http["method"]
    path = http["path"]
    try:
        # Route: POST /jobs
        if http_method == "POST" and path == "/jobs":
            return create_job(event)

        # Route: GET /jobs/{jobId}
        if http_method == "GET" and path.startswith("/jobs/"):
            return get_job(event)

        # Unsupported route
        return {
            "statusCode": 404,
            "headers": {"Content-Type": "application/json"},
            "body": json.dumps(
                ErrorResponse(
                    errorCode="NOT_FOUND",
                    message=f"Route not found: {http_method} {path}"
                ).model_dump(by_alias=True)
            )
        }

    except Exception as e:
        logger.error(f"Unexpected error in lambda_handler: {str(e)}", exc_info=True)
        return {
            "statusCode": 500,
            "headers": {"Content-Type": "application/json"},
            "body": json.dumps(
                ErrorResponse(
                    errorCode="INTERNAL_ERROR",
                    message="An unexpected error occurred"
                ).model_dump(by_alias=True)
            )
        }


def create_job(event):
    """Handle POST /jobs request.

    Validates request, creates DynamoDB record, starts Step Functions execution.

    Args:
        event: API Gateway event.

    Returns:
        202 response with jobId and status, or error response.
    """
    try:
        # Parse and validate request body
        try:
            body = json.loads(event.get("body", "{}"))
        except json.JSONDecodeError as e:
            logger.warning(f"Invalid JSON: {str(e)}")
            return {
                "statusCode": 400,
                "headers": {"Content-Type": "application/json"},
                "body": json.dumps(
                    ErrorResponse(
                        errorCode="INVALID_REQUEST",
                        message=f"Invalid JSON: {str(e)}"
                    ).model_dump(by_alias=True)
                )
            }

        request = CreateJobRequest.model_validate(body)

        # Generate job ID
        job_id = uuid4().hex

        # Calculate schema checksum
        schema_checksum = generate_schema_checksum(request.extraction_schema)

        # Get current timestamp
        timestamp = get_current_timestamp()

        # Create DynamoDB item
        dynamodb_item = {
            "jobId": {"S": job_id},
            "status": {"S": "PENDING"},
            "fileUrl": {"S": request.file_url},
            "schemaChecksum": {"S": schema_checksum},
            "callbackUrl": {"S": str(request.callback_url)},
            "webhookDelivered": {"BOOL": False},
            "createdAt": {"S": timestamp},
            "updatedAt": {"S": timestamp}
        }

        # Store in DynamoDB
        dynamodb_client.put_item(
            TableName=JOBS_TABLE_NAME,
            Item=dynamodb_item
        )

        logger.info(f"Created job record in DynamoDB", extra={"job_id": job_id})

        # Start Step Functions execution
        step_input = {
            "jobId": job_id,
            "fileUrl": request.file_url,
            "callbackUrl": str(request.callback_url),
            "schema": request.extraction_schema
        }

        stepfunctions_client.start_execution(
            stateMachineArn=STATE_MACHINE_ARN,
            name=job_id,  # Use jobId for idempotency
            input=json.dumps(step_input)
        )

        logger.info(f"Started Step Functions execution", extra={"job_id": job_id})

        # Return success response
        return {
            "statusCode": 202,
            "headers": {"Content-Type": "application/json"},
            "body": json.dumps({
                "jobId": job_id,
                "status": "PENDING"
            })
        }

    except ValidationError as e:
        logger.warning(f"Validation error: {str(e)}")
        return {
            "statusCode": 400,
            "headers": {"Content-Type": "application/json"},
            "body": json.dumps(
                ErrorResponse(
                    errorCode="INVALID_REQUEST",
                    message=str(e)
                ).model_dump(by_alias=True)
            )
        }

    except ClientError as e:
        error_code = e.response['Error']['Code']
        logger.error(f"AWS ClientError: {error_code} - {str(e)}")
        return {
            "statusCode": 500,
            "headers": {"Content-Type": "application/json"},
            "body": json.dumps(
                ErrorResponse(
                    errorCode="INTERNAL_ERROR",
                    message=f"AWS service error: {error_code}"
                ).model_dump(by_alias=True)
            )
        }


def get_job(event):
    """Handle GET /jobs/{jobId} request.

    Retrieves job record from DynamoDB.

    Args:
        event: Lambda Function URL or API Gateway event.

    Returns:
        200 response with job data, or 404 if not found.
    """
    try:
        # Extract jobId from path parameters or rawPath
        # Lambda Function URL uses rawPath, API Gateway uses pathParameters
        job_id = None

        # Try pathParameters first (API Gateway)
        if "pathParameters" in event and event["pathParameters"]:
            job_id = event["pathParameters"].get("jobId")

        # If not found, parse from rawPath or requestContext.http.path (Lambda Function URL)
        if not job_id:
            path = event.get("rawPath") or event.get("requestContext", {}).get("http", {}).get("path", "")
            # Parse /jobs/{jobId} pattern
            if path.startswith("/jobs/"):
                job_id = path.split("/jobs/", 1)[1].split("/")[0]

        if not job_id:
            return {
                "statusCode": 400,
                "headers": {"Content-Type": "application/json"},
                "body": json.dumps(
                    ErrorResponse(
                        errorCode="INVALID_REQUEST",
                        message="Missing jobId parameter"
                    ).model_dump(by_alias=True)
                )
            }

        # Get item from DynamoDB
        response = dynamodb_client.get_item(
            TableName=JOBS_TABLE_NAME,
            Key={"jobId": {"S": job_id}}
        )

        # Check if item exists
        if "Item" not in response:
            logger.info(f"Job not found", extra={"job_id": job_id})
            return {
                "statusCode": 404,
                "headers": {"Content-Type": "application/json"},
                "body": json.dumps(
                    ErrorResponse(
                        errorCode="JOB_NOT_FOUND",
                        message="Job not found"
                    ).model_dump(by_alias=True)
                )
            }

        # Map DynamoDB item to response format
        item = response["Item"]
        job_data = {
            "jobId": item["jobId"]["S"],
            "status": item["status"]["S"],
        }

        # Add optional fields if present
        if "confidence" in item:
            job_data["confidence"] = float(item["confidence"]["N"])

        if "resultUrl" in item:
            job_data["resultUrl"] = item["resultUrl"]["S"]

        if "errorMessage" in item:
            job_data["errorMessage"] = item["errorMessage"]["S"]

        if "ocrProcessingTimeSeconds" in item:
            job_data["ocrProcessingTimeSeconds"] = float(item["ocrProcessingTimeSeconds"]["N"])

        if "llmProcessingTimeSeconds" in item:
            job_data["llmProcessingTimeSeconds"] = float(item["llmProcessingTimeSeconds"]["N"])

        if "llmTokenUsage" in item:
            # Parse the nested Map structure from DynamoDB
            token_usage_map = item["llmTokenUsage"]["M"]
            job_data["llmTokenUsage"] = {
                "prompt_tokens": int(token_usage_map["prompt_tokens"]["N"]),
                "completion_tokens": int(token_usage_map["completion_tokens"]["N"])
            }

        # Add validation result fields if present
        if "validationResult" in item:
            validation_map = item["validationResult"]["M"]
            validation_result = {}
            if "validation_status" in validation_map:
                validation_result["validation_status"] = validation_map["validation_status"]["S"]
            if "validation_error" in validation_map and "S" in validation_map["validation_error"]:
                validation_result["validation_error"] = validation_map["validation_error"]["S"]
            job_data["validationResult"] = validation_result

        # Add webhook fields if present
        if "callbackUrl" in item:
            job_data["callbackUrl"] = item["callbackUrl"]["S"]

        if "webhookDelivered" in item:
            job_data["webhookDelivered"] = item["webhookDelivered"]["BOOL"]

        if "webhookDeliveredAt" in item:
            job_data["webhookDeliveredAt"] = item["webhookDeliveredAt"]["S"]

        logger.info(f"Retrieved job", extra={"job_id": job_id})

        return {
            "statusCode": 200,
            "headers": {"Content-Type": "application/json"},
            "body": json.dumps(job_data)
        }

    except ClientError as e:
        error_code = e.response['Error']['Code']
        logger.error(f"AWS ClientError: {error_code} - {str(e)}")
        return {
            "statusCode": 500,
            "headers": {"Content-Type": "application/json"},
            "body": json.dumps(
                ErrorResponse(
                    errorCode="INTERNAL_ERROR",
                    message=f"AWS service error: {error_code}"
                ).model_dump(by_alias=True)
            )
        }
