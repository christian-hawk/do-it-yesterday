import json
import os
from jsonschema import Draft7Validator
from src.shared.services import S3Service

MAX_RETRIES = 2
BUCKET_NAME = os.getenv("BUCKET_NAME", "doc-pipe-poc-bucket")


def format_validation_errors(errors: list[dict[str, str]]) -> str:
    if not errors:
        return ""

    formatted_lines = [f"{err['path']}: {err['message']}" for err in errors[:5]]

    if len(errors) > 5:
        formatted_lines.append(f"... and {len(errors) - 5} more errors")

    return "\n".join(formatted_lines)


def validate_against_schema(data: dict, schema: dict) -> tuple[bool, list[dict[str, str]]]:
    validator = Draft7Validator(schema)
    validation_errors = []

    for error in validator.iter_errors(data):
        path_parts = ".".join(str(p) for p in error.absolute_path)
        path = f"$.{path_parts}" if path_parts else "$"
        validation_errors.append({
            "path": path,
            "message": error.message
        })

    return len(validation_errors) == 0, validation_errors


def update_session_validation_result(
    session_data: dict,
    validation_result: dict
) -> dict:
    if session_data.get("attempts"):
        session_data["attempts"][-1]["validationResult"] = validation_result
    return session_data


def finalize_session(session_data: dict, final_result: dict) -> dict:
    session_data["finalResult"] = final_result
    return session_data


def lambda_handler(event: dict, context) -> dict:
    """Main Lambda handler for LLM validation task.

    Args:
        event: Step Functions event containing jobId, schema, llmResult, retryCount.
        context: Lambda context object.

    Returns:
        Dictionary with validation_status, validation_error, and shouldRetry.
    """
    schema = event["schema"]
    llm_result = event["llmResult"]
    retry_count = event.get("retryCount", 0)

    s3_service = S3Service()

    data_json = s3_service.download(BUCKET_NAME, llm_result["s3_result_key"])
    data = json.loads(data_json)

    is_valid, errors = validate_against_schema(data, schema)

    if is_valid:
        return {
            "validation_status": "VALID",
            "validation_error": None,
            "shouldRetry": False
        }

    if retry_count < MAX_RETRIES:
        return {
            "shouldRetry": True,
            "errors": errors
        }

    error_message = format_validation_errors(errors)
    return {
        "validation_status": "LOW_CONFIDENCE",
        "validation_error": error_message,
        "shouldRetry": False
    }
