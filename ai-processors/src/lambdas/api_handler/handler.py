"""API Handler Lambda - Ingestion Module.

Entry point for API Gateway requests to create and retrieve jobs.
"""

import json
import os
from urllib.parse import urlparse
from uuid import uuid4

import boto3
from botocore.exceptions import ClientError
from pydantic import ValidationError
from jsonschema import Draft7Validator
from jsonschema.exceptions import SchemaError

from src.shared.models.enums import DocumentInputType
from src.shared.services.s3_service import S3Service
from src.shared.services.dynamodb_service import DynamoDBService
from src.shared.models import CreateJobRequest, ErrorResponse, JobRecord, JobStatus
from src.shared.models.api_models import GetJobResponse, GetJobResponseFinished
from src.shared.utils import get_logger, generate_schema_checksum, get_current_timestamp
from .prompts import CONSOLIDATION_SYSTEM_PROMPT_TEMPLATE, EXTRACTION_SYSTEM_PROMPT_TEMPLATE


# Initialize logger
logger = get_logger("api_handler")

# Initialize boto3 clients at module level (connection reuse across invocations)
ENDPOINT_URL = os.environ.get("AWS_ENDPOINT_URL")
dynamodb_client = boto3.client('dynamodb', endpoint_url=ENDPOINT_URL)
stepfunctions_client = boto3.client('stepfunctions', endpoint_url=ENDPOINT_URL)

# Environment variables
JOBS_TABLE_NAME = os.environ["JOBS_TABLE_NAME"]
EXTRACTION_STATE_MACHINE_ARN = os.environ["EXTRACTION_STATE_MACHINE_ARN"]
CONSOLIDATION_STATE_MACHINE_ARN = os.environ["CONSOLIDATION_STATE_MACHINE_ARN"]
BUCKET_NAME = os.environ["BUCKET_NAME"]
REQUIRE_HTTPS_CALLBACK = os.environ.get('REQUIRE_HTTPS_CALLBACK', 'true').lower() != 'false'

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


def validate_https_callback(callback_url: str) -> None:
    """Validate callback URL uses HTTPS when required.

    Raises:
        ValueError: If HTTPS is required and URL uses HTTP.
    """
    if REQUIRE_HTTPS_CALLBACK and str(callback_url).startswith('http://'):
        raise ValueError("callback_url must use HTTPS in this environment")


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

def _extract_dynamodb_string(string_dict: dict[str, str]) -> str:
    """Extract string value from DynamoDB string attribute."""
    if not isinstance(string_dict, dict) or len(string_dict) != 1:
        raise ValueError("Expected a dict with exactly one key/value pair.")
    if "S" not in string_dict:
        raise ValueError("Expected DynamoDB string attribute with 'S' key.")
    return string_dict["S"]


def _extract_dynamodb_number(numeric_dict: dict[str, str]) -> float:
    """Extract numeric value from DynamoDB number attribute."""
    if not isinstance(numeric_dict, dict) or len(numeric_dict) != 1:
        raise ValueError("Expected a dict with exactly one key/value pair.")
    if "N" not in numeric_dict:
        raise ValueError("Expected DynamoDB number attribute with 'N' key.")
    return float(numeric_dict["N"])


def _extract_dynamodb_boolean(bool_dict: dict[str, bool]) -> bool:
    """Extract boolean value from DynamoDB boolean attribute."""
    if not isinstance(bool_dict, dict) or len(bool_dict) != 1:
        raise ValueError("Expected a dict with exactly one key/value pair.")
    if "BOOL" not in bool_dict:
        raise ValueError("Expected DynamoDB boolean attribute with 'BOOL' key.")
    return bool_dict["BOOL"]


def _extract_dynamodb_map(map_dict: dict) -> dict:
    """Extract Map value from DynamoDB Map attribute."""
    if "M" not in map_dict:
        raise ValueError("Expected DynamoDB Map attribute with 'M' key.")
    return map_dict["M"]


def _extract_validation_result_from_dynamodb_map(validation_result_map: dict) -> dict[str, object] | None:
    """Extract validationResult from DynamoDB Map structure."""
    validation_result: dict[str, object] = {}
    if "validation_status" in validation_result_map:
        validation_result["validation_status"] = _extract_dynamodb_string(validation_result_map["validation_status"])
    if "validation_error" in validation_result_map and "S" in validation_result_map["validation_error"]:
        validation_result["validation_error"] = _extract_dynamodb_string(validation_result_map["validation_error"])
    return validation_result if validation_result else None


def _extract_validation_result_from_dynamodb(validation_result_item: dict) -> dict[str, object] | None:
    """Extract validationResult from DynamoDB item structure."""
    validation_result_map = _extract_dynamodb_map(validation_result_item)
    return _extract_validation_result_from_dynamodb_map(validation_result_map)


def _extract_llm_token_usage_from_dynamodb_map(token_usage_map: dict) -> dict[str, int]:
    """Extract llmTokenUsage from DynamoDB Map structure."""
    return {
        "prompt_tokens": int(_extract_dynamodb_number(token_usage_map["prompt_tokens"])),
        "completion_tokens": int(_extract_dynamodb_number(token_usage_map["completion_tokens"])),
    }


def _extract_doc_type_validation_from_dynamodb_map(doc_type_validation_map: dict) -> dict[str, object]:
    """Extract docTypeValidation from DynamoDB Map structure."""
    doc_type_validation: dict[str, object] = {
        "valid": _extract_dynamodb_boolean(doc_type_validation_map["valid"]),
        "title_found": _extract_dynamodb_boolean(doc_type_validation_map["title_found"]),
    }
    # Map optional string fields (skip NULL values)
    for optional_string_field in ["reason", "page_text_preview"]:
        if optional_string_field in doc_type_validation_map:
            field_value = doc_type_validation_map[optional_string_field]
            # Skip NULL values - only extract actual strings
            if "S" in field_value:
                doc_type_validation[optional_string_field] = _extract_dynamodb_string(field_value)
    return doc_type_validation


def _extract_doc_type_validation_from_dynamodb(doc_type_validation_item: dict) -> dict[str, object]:
    """Extract docTypeValidation from DynamoDB item structure."""
    doc_type_validation_map = _extract_dynamodb_map(doc_type_validation_item)
    return _extract_doc_type_validation_from_dynamodb_map(doc_type_validation_map)


def _extract_job_data(item: dict, status: str) -> dict[str, object]:
    """Extract job data from DynamoDB item for API response."""
    # Required fields for API response (exclude internal fields)
    job_data: dict[str, object] = {
        "jobId": _extract_dynamodb_string(item["jobId"]),
        "status": status,
        "callbackUrl": _extract_dynamodb_string(item["callbackUrl"]),
    }

    # Optional validation_result
    if "validationResult" in item:
        job_data["validationResult"] = _extract_validation_result_from_dynamodb(item["validationResult"])

    # Map optional numeric fields
    for number_field_name in ["confidence", "ocrProcessingTimeSeconds", "llmProcessingTimeSeconds"]:
        if number_field_name in item:
            job_data[number_field_name] = _extract_dynamodb_number(item[number_field_name])

    # Map optional string fields
    for string_field_name in ["resultUrl", "errorMessage", "webhookDeliveredAt", "inputType"]:
        if string_field_name in item:
            job_data[string_field_name] = _extract_dynamodb_string(item[string_field_name])

    # Map optional boolean field
    if "webhookDelivered" in item:
        job_data["webhookDelivered"] = _extract_dynamodb_boolean(item["webhookDelivered"])

    # Complex structures
    if "llmTokenUsage" in item:
        token_usage_map = _extract_dynamodb_map(item["llmTokenUsage"])
        job_data["llmTokenUsage"] = _extract_llm_token_usage_from_dynamodb_map(token_usage_map)

    # Optional doc_type_validation
    if "docTypeValidation" in item:
        job_data["docTypeValidation"] = _extract_doc_type_validation_from_dynamodb(item["docTypeValidation"])

    return job_data


def _create_response_model(job_data: dict[str, object], status: str) -> GetJobResponse | GetJobResponseFinished:
    """Create appropriate response model based on job status."""
    if status == "COMPLETED":
        return GetJobResponseFinished.model_validate(job_data)
    return GetJobResponse.model_validate(job_data)


def _map_dynamodb_to_api_model(item: dict) -> GetJobResponse | GetJobResponseFinished:  # noqa: D401
    """Convert DynamoDB item structure to API response model."""
    status = _extract_dynamodb_string(item["status"])
    logger.debug(f"extracted status = {status}, type = {type(status)}")
    job_data = _extract_job_data(item, status)
    logger.debug(f"job_data status = {job_data.get('status')}")
    return _create_response_model(job_data, status)

# --------------------------------------------------------------------


def lambda_handler(event, context):

    http = event["requestContext"]["http"]
    http_method = http["method"]
    path = http["path"]
    try:
        if http_method == "POST" and path == "/jobs":
            return create_job(event)

        if http_method == "GET" and path.startswith("/jobs/"):
            return get_job(event)

        if http_method == "POST" and path == "/consolidation-jobs":
            return create_consolidation_job(event)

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

def download_documents_from_s3(file_url: str) -> str:
    """Download documents from S3."""
    logger.info("Downloading documents from S3", extra={"documents_key": file_url})
    s3_service = S3Service()
    documents = s3_service.download(BUCKET_NAME, file_url)
    return documents

def save_documents_to_s3(documents: list[dict], key: str):
    consolidation_data = {
            'data': documents
        }
    s3_service = S3Service()
    s3_service.upload(BUCKET_NAME, key, json.dumps(consolidation_data))

def make_new_job_record(job_id: str, file_url: str, callback_url: str, schema_checksum: str, input_type: DocumentInputType):
    job_record = JobRecord(
        job_id=job_id,
        status=JobStatus.PENDING,
        file_url=file_url,
        callback_url=callback_url,
        schema_checksum=schema_checksum,
        webhook_delivered=False,
        input_type=input_type,
        created_at=get_current_timestamp(),
        updated_at=get_current_timestamp(),
    )
    return job_record


def create_consolidation_job(event: dict):
    """Handle POST /jobs request.

    Validates request, creates DynamoDB record, starts Step Functions execution.

    Args:
        event: API Gateway event.
    """
    logger.info("Creating consolidation job")
    body = {}
    try:
        try:
            
            body = json.loads(event.get("body", "{}"))
            logger.debug("body", extra={"body": body})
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

        validate_https_callback(str(request.callback_url))

        # Validate JSON Schema Draft 7
        try:
            Draft7Validator.check_schema(request.extraction_schema)
        except SchemaError as e:
            return _error_response(
                "INVALID_SCHEMA",
                f"Invalid JSON Schema: {e.message}",
                400
            )

        job_id = uuid4().hex

        schema_checksum = generate_schema_checksum(request.extraction_schema)

        job_record = make_new_job_record(job_id, request.file_url, str(request.callback_url), schema_checksum, DocumentInputType.CONSOLIDATION)

        dynamo_service = DynamoDBService(JOBS_TABLE_NAME)
        dynamo_service.create_job(job_record)
        
        parsed_url = urlparse(request.file_url)
        documents_file_key = parsed_url.path.lstrip('/')

        logger.debug("documents_file_key", extra={"documents_file_key": documents_file_key})

        documents_file_str = download_documents_from_s3(documents_file_key)
        documents_file_json = json.loads(documents_file_str)

        documents = documents_file_json['documents']
        documents_key = f'consolidation/{job_id}/documents.json'
        save_documents_to_s3(documents, documents_key)


        logger.info("Created consolidation job record in DynamoDB", extra={"job_id": job_id})

        # TODO: Map in state machine agnostic inputType

        step_input = {
            "jobId": job_id,
            "fileUrl": request.file_url,
            "callbackUrl": str(request.callback_url),
            "fileTypeDetection": {
                "inputType": DocumentInputType.CONSOLIDATION
            },
            "schema": request.extraction_schema,
            "documentsKey": documents_key,
            "jobsTableName": JOBS_TABLE_NAME,
            "systemPromptTemplate": CONSOLIDATION_SYSTEM_PROMPT_TEMPLATE,
        }

        stepfunctions_client.start_execution(
            stateMachineArn=CONSOLIDATION_STATE_MACHINE_ARN,
            name=job_id,  # Use jobId for idempotency
            input=json.dumps(step_input)
        )

        logger.info("Started Step Functions execution", extra={"job_id": job_id})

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

    except ValueError as e:
        logger.warning(f"Value error: {str(e)}")
        return _error_response("INVALID_REQUEST", str(e), 400)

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


def create_job(event):
    """Handle POST /jobs request.

    Validates request, creates DynamoDB record, starts Step Functions execution.

    Args:
        event: API Gateway event.

    Returns:
        202 response with jobId and status, or error response.
    """
    try:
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

        validate_https_callback(str(request.callback_url))

        # Validate JSON Schema Draft 7
        try:
            Draft7Validator.check_schema(request.extraction_schema)
        except SchemaError as e:
            return _error_response(
                "INVALID_SCHEMA",
                f"Invalid JSON Schema: {e.message}",
                400
            )

        job_id = uuid4().hex

        schema_checksum = generate_schema_checksum(request.extraction_schema)

        timestamp = get_current_timestamp()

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

        dynamodb_client.put_item(
            TableName=JOBS_TABLE_NAME,
            Item=dynamodb_item
        )

        logger.info("Created job record in DynamoDB", extra={"job_id": job_id})

        step_input = {
            "jobId": job_id,
            "fileUrl": request.file_url,
            "callbackUrl": str(request.callback_url),
            "schema": request.extraction_schema,
            "jobsTableName": JOBS_TABLE_NAME,
            "systemPromptTemplate": EXTRACTION_SYSTEM_PROMPT_TEMPLATE
        }

        stepfunctions_client.start_execution(
            stateMachineArn=EXTRACTION_STATE_MACHINE_ARN,
            name=job_id,  # Use jobId for idempotency
            input=json.dumps(step_input)
        )

        logger.info("Started Step Functions execution", extra={"job_id": job_id})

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

    except ValueError as e:
        logger.warning(f"Value error: {str(e)}")
        return _error_response("INVALID_REQUEST", str(e), 400)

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

        job_response = _map_dynamodb_to_api_model(response["Item"])
        logger.info("Retrieved job", extra={"job_id": job_id})
        return _json_response(200, job_response.model_dump(mode="json", by_alias=True, exclude_none=True))

    except ClientError as e:
        error_code = e.response["Error"]["Code"]
        logger.error("AWS ClientError: %s - %s", error_code, str(e))
        return _error_response("INTERNAL_ERROR", f"AWS service error: {error_code}", 500)
