"""LLM Task Lambda - Gemini-based structured data extraction.

Uses Google Gemini REST API to extract structured data from OCR text.
Note: Using direct REST API calls instead of google-generativeai SDK to avoid 80MB grpc dependency.
"""

import json
import os
import time
import requests

from botocore.exceptions import ClientError
from src.shared.models import LLMResult, LLMTokenUsage
from src.shared.models.session import Conversation, ConversationMessage
from src.shared.services import S3Service
from src.shared.utils import get_logger
from src.shared.models.enums import DocumentInputType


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


def build_user_prompt(markdown_text: str, retry_count: int = 0, validation_errors: list[dict] | None = None) -> str:
    """Build user prompt with optional retry context.
    """
    if retry_count > 0 and validation_errors:
        retry_context = f"""
            **RETRY ATTEMPT {retry_count}/2:**
            Your previous response had validation errors.  Fix the errors:
            """
        for error in validation_errors[:len(validation_errors)]:
            retry_context += f"\n- {error['path']}: {error['message']}"

        return f"""
        {retry_context}
        """
    else:
        return f"""
                <Document>
                {markdown_text}
                </Document>
                """

def build_system_prompt(schema: dict) -> str:
    """Build system prompt with optional retry context.

    Args:
        schema: JSON Schema for extraction
    
    Returns:
        System prompt 
    """


    return f"""You are an expert data extraction engine. Your task is to extract information from a markdown document and create a JSON **instance** based on the provided JSON Schema.

                            **CRITICAL Instructions:**
                            1.  Use the JSON Schema below only as a **blueprint** for the structure of your output.
                            2.  Your output must be a single, clean JSON **object** containing the extracted data.
                            3.  **DO NOT** include any JSON Schema keywords in your final output. The output MUST NOT contain keys like "type", "properties", "title", "description", "$ref", "definitions", or "items".
                            4.  **NEVER INVENT OR HALLUCINATE DATA.** If a value is not found in the document, omit the key.
                            5.  **ONLY extract data that explicitly exists in the document.** Do not make assumptions, infer missing data, or create placeholder values.
                            6.  **STRICT DATA FIDELITY:** Do not alter, correct, or reinterpret data to fit the schema. Your task is to extract, not to correct.
                            7.  **OMIT INVALID FIELDS:** If the source text is clearly not a valid representation for the required data type, you **MUST OMIT** the field.
                            8.  **A MISSING FIELD IS CORRECT; AN INVENTED FIELD IS A CRITICAL ERROR.**
                            9.  Your response must contain ONLY the JSON object and nothing else.

                            <JSON Schema>
                            {json.dumps(schema, indent=2)}
                            </JSON Schema>"""



def load_or_init_conversation(job_id: str) -> Conversation:
    try:
        conversation_json = s3_service.download(
            bucket=BUCKET_NAME,
            key=f"conversations/{job_id}/conversation.json"
        )
        return Conversation.model_validate_json(conversation_json)
    except ClientError as e:
        if e.response['Error']['Code'] == 'NoSuchKey':
            return Conversation(
                job_id=job_id,
                messages=[],
                total_processing_time_seconds=0,
                total_token_usage={"prompt_tokens": 0, "completion_tokens": 0}
            )
        raise


def build_contents(conversation: Conversation, user_prompt: str) -> list[dict]:
    contents: list[dict] = []
    for message in conversation.messages:
        contents.append({'role': 'user', 'parts': [{'text': message.user}]})
        contents.append({'role': 'model', 'parts': [{'text': message.model}]})
    contents.append({'role': 'user', 'parts': [{'text': user_prompt}]})
    return contents


def build_payload(system_prompt: str, contents: list[dict]) -> dict:
    return {
        'system_instruction': {
            'parts': [{'text': system_prompt}]
        },
        'contents': contents,
        'generationConfig': {
            'seed': GEMINI_SEED,
            'temperature': 0,
            'responseMimeType': 'application/json'
        }
    }


def call_gemini(payload: dict) -> dict:
    headers = {'Content-Type': 'application/json'}
    response = requests.post(
        f"{GEMINI_API_URL}?key={GEMINI_API_KEY}",
        headers=headers,
        json=payload,
        timeout=600,
        verify=GEMINI_SSL_VERIFY
    )
    if response.status_code != 200:
        raise Exception(f"Gemini API error: {response.status_code} - {response.text}")
    return response.json()


def get_markdown_data(s3_key: str) -> dict:
    """Get markdown data (dict) from S3, from OCR or XLS to Markdown task.

    Args:
        s3_key: S3 key of the markdown data

    Returns:
        Markdown data
    """
    markdown_data_json = s3_service.download(bucket=BUCKET_NAME, key=s3_key)
    return json.loads(markdown_data_json)


def validate_required(job_id: str, schema: dict, markdown_s3_key: dict) -> None:
    if not job_id:
        raise ValueError("jobId is required")
    if not schema:
        raise ValueError("schema is required")
    if not markdown_s3_key:
        raise ValueError("Document markdown reference is required")


def get_llm_response_text(api_response: dict) -> str:
    try:
        return api_response['candidates'][0]['content']['parts'][0]['text']
    except (KeyError, IndexError) as e:
        logger.error(
            f"Unexpected Gemini API response structure: {api_response}",
            exc_info=True
        )
        raise Exception(f"Invalid Gemini API response: {str(e)}")


def validate_json(cleaned_response: str) -> None:
    try:
        json.loads(cleaned_response)
    except json.JSONDecodeError as e:
        logger.error(
            f"LLM returned invalid JSON: {cleaned_response}",
            extra={
                "response_length": len(cleaned_response),
                "json_error": str(e),
                "error_position": getattr(e, 'pos', 'unknown')
            },
            exc_info=True
        )
        raise Exception(f"Invalid JSON from LLM: {str(e)}")


def parse_usage(api_response: dict) -> LLMTokenUsage:
    usage_metadata = api_response.get('usageMetadata', {})
    return LLMTokenUsage(
        prompt_tokens=usage_metadata.get('promptTokenCount', 0),
        completion_tokens=usage_metadata.get('candidatesTokenCount', 0)
    )


def make_conversation_message(
    user_prompt: str,
    llm_response_text: str,
    token_usage: LLMTokenUsage,
    processing_time_seconds: float
) -> ConversationMessage:
    return ConversationMessage(
        user=user_prompt,
        model=llm_response_text,
        processing_time_seconds=processing_time_seconds,
        token_usage={
            "prompt_tokens": token_usage.prompt_tokens,
            "completion_tokens": token_usage.completion_tokens
        }
    )


def make_updated_conversation(
    conversation: Conversation,
    message: ConversationMessage
) -> Conversation:
    return Conversation(
        job_id=conversation.job_id,
        messages=[*conversation.messages, message],
        total_processing_time_seconds=conversation.total_processing_time_seconds + message.processing_time_seconds,
        total_token_usage={
            "prompt_tokens": conversation.total_token_usage["prompt_tokens"] + message.token_usage["prompt_tokens"],
            "completion_tokens": conversation.total_token_usage["completion_tokens"] + message.token_usage["completion_tokens"]
        }
    )


def save_extracted_result(job_id: str, extracted_data: dict) -> str:
    result_s3_key = f"results/{job_id}/extracted-data.json"
    result_json = json.dumps(extracted_data, indent=2)
    s3_service.upload(bucket=BUCKET_NAME, key=result_s3_key, content=result_json)
    return result_s3_key


def save_conversation(job_id: str, conversation: Conversation) -> str:
    key = f"conversations/{job_id}/conversation.json"
    s3_service.upload(
        bucket=BUCKET_NAME,
        key=key,
        content=conversation.model_dump_json()
    )
    return key
def get_markdown_content_key(event: dict) -> str:
    file_type_detection = event['fileTypeDetection']
    file_type = file_type_detection['inputType']

    if file_type in (DocumentInputType.XLSX, DocumentInputType.XLS):
        return event['xls2MarkdownResult']['s3_markdown_key']
    else:
        return event['ocrResult']['s3_raw_result_key']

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
    markdown_content_key = get_markdown_content_key(event)
    retry_count = event.get('retryCount', 0)
    validation_errors = event.get('validationResult', {}).get('errors', [])

    logger.info(
        "Starting LLM extraction task",
        extra={
            "job_id": job_id,
            "retry_count": retry_count,
            "validation_error_count": len(validation_errors)
        }
    )

    try:
        start_time = time.time()
        validate_required(job_id, schema, markdown_content_key)  
        s3_key = get_markdown_content_key(event)
        logger.info(f"Reading Markdown data from S3: {s3_key}", extra={"job_id": job_id})

        markdown_data = get_markdown_data(s3_key)
        markdown_text = markdown_data['markdown_text']

        system_prompt = build_system_prompt(schema)
        user_prompt = build_user_prompt(markdown_text, retry_count, validation_errors)

        logger.info("Calling Gemini API for extraction", extra={"job_id": job_id})

        conversation = load_or_init_conversation(job_id)
        contents = build_contents(conversation, user_prompt)
        payload = build_payload(system_prompt, contents)

        logger.info(
            "Gemini API payload config",
            extra={
                "job_id": job_id,
                "generationConfig": payload['generationConfig'],
                "has_system_instruction": 'system_instruction' in payload,
                "document_length": len(markdown_text)
            }
        )

        api_response = call_gemini(payload)
        llm_response_text = get_llm_response_text(api_response)
        cleaned_response = _clean_markdown_json(llm_response_text)
        validate_json(cleaned_response)
        extracted_data = json.loads(cleaned_response)
        
        token_usage = parse_usage(api_response)
        llm_processing_time = time.time() - start_time
        result_s3_key = save_extracted_result(job_id, extracted_data)

        logger.info(
            f"Saved extraction results to S3: {result_s3_key}",
            extra={"job_id": job_id}
        )

        conversation_message = make_conversation_message(
            user_prompt,
            llm_response_text,
            token_usage,
            llm_processing_time
        )
        conversation = make_updated_conversation(conversation, conversation_message)
        conversation_s3_key = save_conversation(job_id, conversation)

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
            token_usage= total_token_usage
        )

        logger.info(
            f"LLM extraction completed - retry_count: {retry_count} - tokens: {token_usage.prompt_tokens + token_usage.completion_tokens}",
            extra={"job_id": job_id}
        )

        result_dict = llm_result.model_dump()
        return result_dict

    except Exception as e:
        logger.error(
            f"Error in LLM task: {str(e)}",
            extra={"job_id": job_id},
            exc_info=True
        )
        raise
