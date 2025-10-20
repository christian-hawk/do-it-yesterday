"""LLM Task Lambda - Gemini-based structured data extraction.

Uses Google Gemini REST API to extract structured data from OCR text.
Note: Using direct REST API calls instead of google-generativeai SDK to avoid 80MB grpc dependency.
"""

import json
import os
import time
import requests
from datetime import datetime, timezone

from botocore.exceptions import ClientError
from src.shared.models import LLMResult, LLMTokenUsage
from src.shared.services import S3Service
from src.shared.utils import get_logger

# Initialize logger
logger = get_logger("llm_task")

# Gemini API configuration
GEMINI_API_KEY = os.environ.get('GEMINI_API_KEY')
GEMINI_MODEL = 'gemini-2.5-pro'
# Allow URL override for testing (defaults to production URL)
GEMINI_API_URL = os.environ.get(
    'GEMINI_API_URL',
    f'https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent'
)
# SSL verification (defaults to True for production)
GEMINI_SSL_VERIFY = os.environ.get('GEMINI_SSL_VERIFY', 'true').lower() != 'false'

# Initialize services
BUCKET_NAME = os.environ['BUCKET_NAME']
ENDPOINT_URL = os.environ.get('AWS_ENDPOINT_URL')

s3_service = S3Service(endpoint_url=ENDPOINT_URL)


def _clean_markdown_json(text: str) -> str:
    """Remove markdown code blocks from LLM response.

    Args:
        text: Raw LLM response text

    Returns:
        Cleaned JSON string without markdown formatting
    """
    cleaned = text.strip()

    # Remove markdown code blocks (```json ... ``` or ``` ... ```)
    if cleaned.startswith('```'):
        lines = cleaned.split('\n')
        # Remove first line (```json or ```)
        if lines[0].startswith('```'):
            lines = lines[1:]
        # Remove last line (```)
        if lines and lines[-1].strip() == '```':
            lines = lines[:-1]
        cleaned = '\n'.join(lines).strip()

    return cleaned


def update_conversation_session(
    job_id: str,
    schema: dict,
    attempt_number: int,
    system_prompt: str,
    user_prompt: str,
    response: dict,
    token_usage: dict,
    processing_time: float
) -> str:
    """Update conversation session in S3 with new attempt.

    Creates new session if doesn't exist, otherwise appends to existing.

    Args:
        job_id: Job identifier
        schema: JSON Schema used for extraction
        attempt_number: Current attempt number (1, 2, etc.)
        system_prompt: System prompt used in this attempt
        user_prompt: User prompt used in this attempt
        response: LLM response/extracted data
        token_usage: Token usage dict with prompt_tokens and completion_tokens
        processing_time: Processing time in seconds

    Returns:
        S3 key where session is stored
    """
    # Use module-level s3_service for connection reuse (Lambda optimization)
    session_key = f"sessions/{job_id}/conversation.json"

    # Try to load existing session
    try:
        session_json = s3_service.download(bucket=BUCKET_NAME, key=session_key)
        session = json.loads(session_json)
    except ClientError as e:
        if e.response['Error']['Code'] == 'NoSuchKey':
            # Create new session
            session = {
                "jobId": job_id,
                "schema": schema,
                "attempts": [],
                "totalProcessingTimeSeconds": 0.0,
                "totalTokenUsage": {"prompt_tokens": 0, "completion_tokens": 0}
            }
        else:
            raise

    # Append new attempt
    attempt = {
        "attemptNumber": attempt_number,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "systemPrompt": system_prompt,
        "userPrompt": user_prompt,
        "response": response,
        "tokenUsage": token_usage,
        "processingTimeSeconds": processing_time
    }
    session["attempts"].append(attempt)

    # Update aggregates
    session["totalProcessingTimeSeconds"] += processing_time
    session["totalTokenUsage"]["prompt_tokens"] += token_usage.get("prompt_tokens", 0)
    session["totalTokenUsage"]["completion_tokens"] += token_usage.get("completion_tokens", 0)

    # Upload to S3
    s3_service.upload(bucket=BUCKET_NAME, key=session_key, content=json.dumps(session, indent=2))

    return session_key


def build_system_prompt(schema: dict, retry_count: int = 0, validation_errors: list[dict] | None = None) -> str:
    """Build system prompt with optional retry context.

    Args:
        schema: JSON Schema for extraction
        retry_count: Current retry attempt number (0 = first attempt)
        validation_errors: List of validation error dicts with 'path' and 'message' keys

    Returns:
        System prompt string with retry context if applicable
    """
    if validation_errors is None:
        validation_errors = []

    base_prompt = f"""You are an expert data extraction engine. Your task is to extract information from a markdown document and create a JSON **instance** based on the provided JSON Schema.

                            **CRITICAL Instructions:**
                            1.  Use the JSON Schema below only as a **blueprint** for the structure of your output.
                            2.  Your output must be a single, clean JSON **object** containing the extracted data.
                            3.  **DO NOT** include any JSON Schema keywords in your final output. The output MUST NOT contain keys like "type", "properties", "title", "description", "$ref", "definitions", or "items".
                            4.  **NEVER INVENT OR HALLUCINATE DATA.** If a value is not found in the document, use `null` for that field. Do not omit the key.
                            5.  **ONLY extract data that explicitly exists in the document.** Do not make assumptions, infer missing data, or create placeholder values.
                            6.  Your response must contain ONLY the JSON object and nothing else.

                            <JSON Schema>
                            {json.dumps(schema, indent=2)}
                            </JSON Schema>"""

    if retry_count > 0 and validation_errors:
        retry_context = f"""

**RETRY ATTEMPT {retry_count}/2:**
Your previous response had validation errors. Please fix:
"""
        for error in validation_errors[:5]:
            retry_context += f"\n- {error['path']}: {error['message']}"

        if len(validation_errors) > 5:
            retry_context += f"\n- ... and {len(validation_errors) - 5} more errors"

        base_prompt += retry_context

    return base_prompt


def lambda_handler(event, _context):
    """Lambda handler for LLM extraction task.

    Args:
        event: Step Functions input with jobId, schema, ocrResult.
               Optional: retryCount (int), validationErrors (list[dict]).
        context: Lambda context object.

    Returns:
        LLMResult dictionary with metadata and S3 reference (no extracted_data).
    """
    job_id = event['jobId']
    schema = event['schema']
    ocr_result = event['ocrResult']
    retry_count = event.get('retryCount', 0)
    validation_errors = event.get('validationErrors', [])

    logger.info(
        f"Starting LLM extraction task",
        extra={
            "job_id": job_id,
            "retry_count": retry_count,
            "validation_error_count": len(validation_errors)
        }
    )

    try:
        # Record start time for processing metric
        start_time = time.time()

        # Validate required inputs
        if not job_id:
            raise ValueError("jobId is required")
        if not schema:
            raise ValueError("schema is required")
        if not ocr_result or 's3_raw_result_key' not in ocr_result:
            raise ValueError("Document reference is required")

        # Download OCR raw data from S3
        s3_key = ocr_result['s3_raw_result_key']
        logger.info(f"Reading OCR data from S3: {s3_key}", extra={"job_id": job_id})

        ocr_data_json = s3_service.download(bucket=BUCKET_NAME, key=s3_key)
        ocr_data = json.loads(ocr_data_json)

        # Extract markdown_text from OCR data
        markdown_text = ocr_data['markdown_text']

        # Construct system and user prompts
        system_prompt = build_system_prompt(schema, retry_count, validation_errors)

        user_prompt = f"""
                        <Document>
                        {markdown_text}
                        </Document>
                        """

        logger.info(f"Calling Gemini API for extraction", extra={"job_id": job_id})

        # Call Gemini REST API
        headers = {'Content-Type': 'application/json'}
        payload = {
            'system_instruction': {
                'parts': [{'text': system_prompt}]
            },
            'contents': [{
                'parts': [{'text': user_prompt}]
            }],
            'generationConfig': {
                'temperature': 0,
                'responseMimeType': 'application/json'
            }
        }

        # Log payload for debugging (excluding document content for brevity)
        logger.info(
            f"Gemini API payload config",
            extra={
                "job_id": job_id,
                "generationConfig": payload['generationConfig'],
                "has_system_instruction": 'system_instruction' in payload,
                "document_length": len(markdown_text)
            }
        )

        response = requests.post(
            f"{GEMINI_API_URL}?key={GEMINI_API_KEY}",
            headers=headers,
            json=payload,
            timeout=600,  # 10 minute timeout for LLM
            verify=GEMINI_SSL_VERIFY
        )

        if response.status_code != 200:
            error_msg = f"Gemini API error: {response.status_code} - {response.text}"
            logger.error(error_msg, extra={"job_id": job_id, "status_code": response.status_code})
            raise Exception(error_msg)

        api_response = response.json()

        # Extract generated text from response
        try:
            llm_response_text = api_response['candidates'][0]['content']['parts'][0]['text']
        except (KeyError, IndexError) as e:
            logger.error(
                f"Unexpected Gemini API response structure: {api_response}",
                extra={"job_id": job_id},
                exc_info=True
            )
            raise Exception(f"Invalid Gemini API response: {str(e)}")

        # Parse LLM response as JSON
        cleaned_response = _clean_markdown_json(llm_response_text)
        try:
            extracted_data = json.loads(cleaned_response)
            logger.info(f"Successfully parsed JSON with {len(extracted_data)} top-level fields", extra={"job_id": job_id})
        except json.JSONDecodeError as e:
            logger.error(
                f"LLM returned invalid JSON: {llm_response_text}",
                extra={
                    "job_id": job_id, 
                    "response_length": len(llm_response_text),
                    "json_error": str(e),
                    "error_position": getattr(e, 'pos', 'unknown')
                },
                exc_info=True
            )
            raise Exception(f"Invalid JSON from LLM: {str(e)}")

        # Extract token usage metrics
        usage_metadata = api_response.get('usageMetadata', {})
        token_usage = LLMTokenUsage(
            prompt_tokens=usage_metadata.get('promptTokenCount', 0),
            completion_tokens=usage_metadata.get('candidatesTokenCount', 0)
        )

        # Calculate LLM processing time
        llm_processing_time = time.time() - start_time

        # Save extracted JSON to S3
        result_s3_key = f"results/{job_id}/extracted-data.json"
        result_json = json.dumps(extracted_data, indent=2)
        
        s3_service.upload(
            bucket=BUCKET_NAME,
            key=result_s3_key,
            content=result_json
        )

        logger.info(
            f"Saved extraction results to S3: {result_s3_key}",
            extra={"job_id": job_id}
        )

        # Update conversation session in S3
        token_usage_dict = {
            "prompt_tokens": token_usage.prompt_tokens,
            "completion_tokens": token_usage.completion_tokens
        }
        s3_session_key = update_conversation_session(
            job_id=job_id,
            schema=schema,
            attempt_number=retry_count + 1,
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            response=extracted_data,
            token_usage=token_usage_dict,
            processing_time=llm_processing_time
        )

        # Construct LLMResult contract (without extracted_data)
        llm_result = LLMResult(
            job_id=job_id,
            s3_result_key=result_s3_key,
            llm_processing_time_seconds=llm_processing_time,
            token_usage=token_usage
        )

        logger.info(
            f"LLM extraction completed - tokens: {token_usage.prompt_tokens + token_usage.completion_tokens}",
            extra={"job_id": job_id}
        )

        # Return LLMResult as dictionary with session key
        result_dict = llm_result.model_dump()
        result_dict["s3_session_key"] = s3_session_key
        return result_dict

    except Exception as e:
        logger.error(
            f"Error in LLM task: {str(e)}",
            extra={"job_id": job_id},
            exc_info=True
        )
        raise
