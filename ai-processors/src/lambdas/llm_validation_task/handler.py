import json
import os
from jsonschema import Draft7Validator
from src.shared.services import S3Service
from src.shared.utils import get_logger

logger = get_logger("llm_validation_task")

MAX_RETRIES = 2
BUCKET_NAME = os.getenv("BUCKET_NAME", "qc-pdf-parser")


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
    job_id = event.get("jobId", "unknown")
    schema = event["schema"]
    llm_result = event["llmResult"]
    retry_count = event.get("retryCount", 0)

    logger.info(
        f"Starting LLM validation task on job_id ${job_id}",
        extra={"job_id": job_id, "retry_count": retry_count}
    )

    try:
        s3_service = S3Service()

        logger.info(
            f"Downloading LLM result from S3: {llm_result['s3_result_key']}",
            extra={"job_id": job_id}
        )
        data_json = s3_service.download(BUCKET_NAME, llm_result["s3_result_key"])
        data = json.loads(data_json)

        logger.info(
            f"Running schema validation on job_id ${job_id}",
            extra={"job_id": job_id}
        )
        is_valid, errors = validate_against_schema(data, schema)

        if is_valid:
            logger.info(
                "Validation passed - schema is valid",
                extra={"job_id": job_id}
            )
            return {
                "validation_status": "VALID",
                "validation_error": None,
                "shouldRetry": False
            }

        logger.warning(
            f"Validation failed - {len(errors)} error(s) found",
            extra={"job_id": job_id, "error_count": len(errors)}
        )

        if retry_count < MAX_RETRIES:
            logger.info(
                f"Will retry - attempt {retry_count + 1}/{MAX_RETRIES + 1}",
                extra={"job_id": job_id, "retry_count": retry_count}
            )
            return {
                "shouldRetry": True,
                "errors": errors
            }

        error_message = format_validation_errors(errors)
        logger.warning(
            f"Max retries reached - marking as LOW_CONFIDENCE",
            extra={"job_id": job_id, "total_errors": len(errors)}
        )
        return {
            "validation_status": "LOW_CONFIDENCE",
            "validation_error": error_message,
            "shouldRetry": False
        }

    except Exception as e:
        logger.error(
            f"Validation task failed with exception: {str(e)}",
            extra={"job_id": job_id},
            exc_info=True
        )
        raise
