"""LLM Task Lambda - Gemini-based structured data extraction.

Uses Google Gemini REST API to extract structured data from OCR text.
Note: Using direct REST API calls instead of google-generativeai SDK to avoid 80MB grpc dependency.
"""

import os
import time

from src.shared.models import LLMResult, LLMTokenUsage
from src.shared.services import S3Service
from src.shared.utils import get_logger

from .llm_utils import (
    build_contents,
    build_payload,
    build_system_prompt,
    build_user_prompt,
    call_gemini,
    clean_and_parse_response,
    get_input_content_key,
    get_llm_response_text,
    get_input_dict,
    load_or_init_conversation,
    make_conversation_message,
    make_updated_conversation,
    parse_usage,
    save_conversation,
    save_extracted_result,
    validate_required,
)


logger = get_logger("llm_task")

GEMINI_API_KEY = os.environ.get('GEMINI_API_KEY')
GEMINI_MODEL = 'gemini-2.5-pro'
# Allow URL override for testing (defaults to production URL)
GEMINI_API_URL = os.environ.get(
    'GEMINI_API_URL',
    f'https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent'
)

GEMINI_SSL_VERIFY = os.environ.get('GEMINI_SSL_VERIFY', 'true').lower() != 'false'
GEMINI_SEED = 422442192

BUCKET_NAME = os.environ['BUCKET_NAME']
ENDPOINT_URL = os.environ.get('AWS_ENDPOINT_URL')

s3_service = S3Service(endpoint_url=ENDPOINT_URL)


def lambda_handler(event, _context):
    """Lambda handler for LLM extraction task.

    Args:
        event: Step Functions input with jobId, schema, ocrResult.
               Optional: retryCount (int), validationResult.errors (list[dict]).
        context: Lambda context object.

    Returns:
        LLMResult dictionary with metadata and S3 reference (no extracted_data).
    """
    job_id = event['jobId']
    schema = event['schema']
    retry_count = event.get('retryCount', 0)
    validation_errors = event.get('validationResult', {}).get('errors', [])
    system_prompt_template = event['systemPromptTemplate']

    logger.info(
        "Starting LLM extraction task",
        extra={
            "job_id": job_id,
            "retry_count": retry_count,
            "validation_error_count": len(validation_errors)
        }
    )
    logger.debug("LLMTask received event", extra={"event": event})

    try:
        start_time = time.time()
        s3_key = get_input_content_key(event)
        validate_required(job_id, schema, s3_key)
        logger.info("Reading Markdown data from S3: %s", s3_key, extra={"job_id": job_id})

        input_dict = get_input_dict(s3_service, BUCKET_NAME, s3_key)
        input_data: str = input_dict['data']

        system_prompt = build_system_prompt(system_prompt_template, schema)

        # change to input data
        user_prompt = build_user_prompt(input_data, retry_count, validation_errors)

        logger.info("Calling Gemini API for extraction", extra={"job_id": job_id})

        conversation = load_or_init_conversation(s3_service, BUCKET_NAME, job_id)
        contents = build_contents(conversation, user_prompt)
        payload = build_payload(system_prompt, contents, GEMINI_SEED)

        logger.info(
            "Gemini API payload config",
            extra={
                "job_id": job_id,
                "has_system_instruction": 'system_instruction' in payload,
                "document_length": len(input_data)
            }
        )

        api_response = call_gemini(payload, GEMINI_API_URL, GEMINI_API_KEY, GEMINI_SSL_VERIFY)
        llm_response_text = get_llm_response_text(api_response)
        extracted_data = clean_and_parse_response(llm_response_text)

        token_usage = parse_usage(api_response)
        llm_processing_time = time.time() - start_time
        result_s3_key = save_extracted_result(s3_service, BUCKET_NAME, job_id, extracted_data)

        logger.info(
            "Saved extraction results to S3: %s",
            result_s3_key,
            extra={"job_id": job_id}
        )

        conversation_message = make_conversation_message(
            user_prompt,
            llm_response_text,
            token_usage,
            llm_processing_time
        )
        conversation = make_updated_conversation(conversation, conversation_message)
        conversation_s3_key = save_conversation(s3_service, BUCKET_NAME, job_id, conversation)

        total_token_usage = LLMTokenUsage(
            prompt_tokens=conversation.total_token_usage["prompt_tokens"],
            completion_tokens=conversation.total_token_usage["completion_tokens"]
        )

        llm_result = LLMResult(
            job_id=job_id,
            s3_result_key=result_s3_key,
            s3_conversation_key=conversation_s3_key,
            retry_count=retry_count,
            llm_processing_time_seconds=conversation.total_processing_time_seconds,
            token_usage=total_token_usage
        )

        total_tokens = token_usage.prompt_tokens + token_usage.completion_tokens
        logger.info(
            "LLM extraction completed - retry_count: %d - tokens: %d",
            retry_count,
            total_tokens,
            extra={"job_id": job_id}
        )

        result_dict = llm_result.model_dump()
        return result_dict

    except Exception as e:
        logger.error(
            "Error in LLM task: %s",
            str(e),
            extra={"job_id": job_id},
            exc_info=True
        )
        raise
