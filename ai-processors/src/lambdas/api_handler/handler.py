"""API Handler Lambda - Ingestion Module.

Entry point for API Gateway requests to create and retrieve jobs.
"""

import json
import os
import boto3
from uuid import uuid4
from botocore.exceptions import ClientError
from pydantic import ValidationError
from jsonschema import Draft7Validator
from jsonschema.exceptions import SchemaError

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

def _json_response(status_code: int, body: dict) -> dict:  # noqa: D401
    """Return a JSON API Gateway-compatible response."""
    return {
        "statusCode": status_code,
        "headers": {"Content-Type": "application/json"},
        "body": json.dumps(body),
    }


def _error_response(error_code: str, message: str, status_code: int) -> dict:  # noqa: D401
    """Shortcut to build standardised error responses."""
    return _json_response(
        status_code,
        ErrorResponse(errorCode=error_code, message=message).model_dump(by_alias=True),
    )


def _extract_job_id(event) -> str | None:  # noqa: D401
    """Extract jobId from pathParameters, rawPath ou requestContext.http.path."""
    # API Gateway (HTTP API)
    if (path_params := event.get("pathParameters")) and isinstance(path_params, dict):
        if path_params.get("jobId"):
            return path_params["jobId"]

    # Lambda Function URLs or other proxies
    path: str = event.get("rawPath") or event.get("requestContext", {}).get("http", {}).get("path", "")
    if path.startswith("/jobs/"):
        return path.split("/jobs/", 1)[1].split("/")[0]

    return None


def _map_dynamodb_item(item: dict) -> dict:  # noqa: D401
    """Convert DynamoDB item structure to JSON-serialisable dict."""
    job_data: dict[str, object] = {
        "jobId": item["jobId"]["S"],
        "status": item["status"]["S"],
    }

    numeric_fields = {
        "confidence": float,
        "ocrProcessingTimeSeconds": float,
        "llmProcessingTimeSeconds": float,
    }
    string_fields = {
        "resultUrl",
        "errorMessage",
        "callbackUrl",
        "webhookDeliveredAt",
    }

    for key, caster in numeric_fields.items():
        if key in item:
            job_data[key] = caster(item[key]["N"])

    for key in string_fields:
        if key in item:
            job_data[key] = item[key]["S"]

    if "webhookDelivered" in item:
        job_data["webhookDelivered"] = item["webhookDelivered"]["BOOL"]

    if "llmTokenUsage" in item:
        usage_map = item["llmTokenUsage"]["M"]
        job_data["llmTokenUsage"] = {
            "prompt_tokens": int(usage_map["prompt_tokens"]["N"]),
            "completion_tokens": int(usage_map["completion_tokens"]["N"]),
        }

    if "validationResult" in item:
        # Check if it's NULL before trying to access as Map
        if "NULL" in item["validationResult"] and item["validationResult"]["NULL"]:
            job_data["validationResult"] = None
        elif "M" in item["validationResult"]:
            v_map = item["validationResult"]["M"]
            validation_result = {}
            if "validation_status" in v_map:
                validation_result["validation_status"] = v_map["validation_status"]["S"]
            if ("validation_error" in v_map) and ("S" in v_map["validation_error"]):
                validation_result["validation_error"] = v_map["validation_error"]["S"]
            job_data["validationResult"] = validation_result

    return job_data

# --------------------------------------------------------------------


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

        # Validate JSON Schema Draft 7
        try:
            Draft7Validator.check_schema(request.extraction_schema)
        except SchemaError as e:
            return _error_response(
                "INVALID_SCHEMA",
                f"Invalid JSON Schema: {e.message}",
                400
            )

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


# Updated implementation using helper functions (significantly fewer branches)
def get_job(event):
    """Handle GET /jobs/{jobId} request."""
    try:
        job_id = _extract_job_id(event)
        if not job_id:
            return _error_response("INVALID_REQUEST", "Missing jobId parameter", 400)

        response = dynamodb_client.get_item(
            TableName=JOBS_TABLE_NAME,
            Key={"jobId": {"S": job_id}},
        )

        if "Item" not in response:
            logger.info("Job not found", extra={"job_id": job_id})
            return _error_response("JOB_NOT_FOUND", "Job not found", 404)

        job_data = _map_dynamodb_item(response["Item"])
        logger.info("Retrieved job", extra={"job_id": job_id})
        return _json_response(200, job_data)

    except ClientError as e:
        error_code = e.response["Error"]["Code"]
        logger.error("AWS ClientError: %s - %s", error_code, str(e))
        return _error_response("INTERNAL_ERROR", f"AWS service error: {error_code}", 500)
