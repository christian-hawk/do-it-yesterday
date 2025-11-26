"""LLM Task utilities - Helper functions for Gemini-based extraction.

Contains prompt building, API interaction, conversation management,
and data processing utilities.
"""

import json
import requests

from botocore.exceptions import ClientError
from src.shared.models import LLMTokenUsage
from src.shared.models.session import Conversation, ConversationMessage
from src.shared.models.enums import DocumentInputType
from src.shared.services import S3Service
from src.shared.utils import get_logger

logger = get_logger("llm_task")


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


def build_user_prompt(
    markdown_text: str,
    retry_count: int = 0,
    validation_errors: list[dict] | None = None
) -> str:
    """Build user prompt with optional retry context."""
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

    return f"""
                <Document>
                {markdown_text}
                </Document>
                """


def build_system_prompt(schema: dict) -> str:
    """Build system prompt with JSON Schema for extraction.

    Args:
        schema: JSON Schema for extraction

    Returns:
        System prompt
    """
    # pylint: disable=line-too-long
    # Prompt string kept on single line for readability - breaking it would make editing harder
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


def load_or_init_conversation(
    s3_service: S3Service,
    bucket_name: str,
    job_id: str
) -> Conversation:
    """Load existing conversation from S3 or initialize a new one.

    Args:
        s3_service: S3 service instance
        bucket_name: S3 bucket name
        job_id: Job identifier

    Returns:
        Conversation object (existing or new)
    """
    try:
        conversation_json = s3_service.download(
            bucket=bucket_name,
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
    """Build Gemini API contents from conversation history.

    Args:
        conversation: Conversation with message history
        user_prompt: Current user prompt to append

    Returns:
        List of content dicts for Gemini API
    """
    contents: list[dict] = []
    for message in conversation.messages:
        contents.append({'role': 'user', 'parts': [{'text': message.user}]})
        contents.append({'role': 'model', 'parts': [{'text': message.model}]})
    contents.append({'role': 'user', 'parts': [{'text': user_prompt}]})
    return contents


def build_payload(
    system_prompt: str,
    contents: list[dict],
    gemini_seed: int
) -> dict:
    """Build Gemini API request payload.

    Args:
        system_prompt: System instruction for the model
        contents: Conversation contents
        gemini_seed: Seed for reproducibility

    Returns:
        Complete payload dict for Gemini API
    """
    return {
        'system_instruction': {
            'parts': [{'text': system_prompt}]
        },
        'contents': contents,
        'generationConfig': {
            'seed': gemini_seed,
            'temperature': 0,
            'responseMimeType': 'application/json'
        }
    }


def call_gemini(
    payload: dict,
    api_url: str,
    api_key: str,
    ssl_verify: bool = True
) -> dict:
    """Call Gemini API with the given payload.

    Args:
        payload: Request payload
        api_url: Gemini API URL
        api_key: Gemini API key
        ssl_verify: Whether to verify SSL certificates

    Returns:
        API response as dict
    """
    headers = {'Content-Type': 'application/json'}
    response = requests.post(
        f"{api_url}?key={api_key}",
        headers=headers,
        json=payload,
        timeout=600,
        verify=ssl_verify
    )
    if response.status_code != 200:
        raise Exception(f"Gemini API error: {response.status_code} - {response.text}")
    return response.json()


def get_markdown_data(
    s3_service: S3Service,
    bucket_name: str,
    s3_key: str
) -> dict:
    """Get markdown data (dict) from S3, from OCR or XLS to Markdown task.

    Args:
        s3_service: S3 service instance
        bucket_name: S3 bucket name
        s3_key: S3 key of the markdown data

    Returns:
        Markdown data dict
    """
    markdown_data_json = s3_service.download(bucket=bucket_name, key=s3_key)
    return json.loads(markdown_data_json)


def validate_required(job_id: str, schema: dict, markdown_s3_key: str) -> None:
    """Validate required input parameters.

    Args:
        job_id: Job identifier
        schema: JSON Schema for extraction
        markdown_s3_key: S3 key for markdown content

    Raises:
        ValueError: If any required parameter is missing
    """
    if not job_id:
        raise ValueError("jobId is required")
    if not schema:
        raise ValueError("schema is required")
    if not markdown_s3_key:
        raise ValueError("Document markdown reference is required")


def get_llm_response_text(api_response: dict) -> str:
    """Extract text from Gemini API response.

    Args:
        api_response: Raw API response

    Returns:
        Extracted text content

    Raises:
        Exception: If response structure is invalid
    """
    try:
        return api_response['candidates'][0]['content']['parts'][0]['text']
    except (KeyError, IndexError) as e:
        logger.error(
            "Unexpected Gemini API response structure: %s",
            api_response,
            exc_info=True
        )
        raise Exception(f"Invalid Gemini API response: {str(e)}") from e


def validate_json(cleaned_response: str) -> None:
    """Validate that response is valid JSON.

    Args:
        cleaned_response: Cleaned response text

    Raises:
        Exception: If JSON is invalid
    """
    try:
        json.loads(cleaned_response)
    except json.JSONDecodeError as e:
        logger.error(
            "LLM returned invalid JSON: %s",
            cleaned_response,
            extra={
                "response_length": len(cleaned_response),
                "json_error": str(e),
                "error_position": getattr(e, 'pos', 'unknown')
            },
            exc_info=True
        )
        raise Exception(f"Invalid JSON from LLM: {str(e)}") from e


def parse_usage(api_response: dict) -> LLMTokenUsage:
    """Parse token usage from API response.

    Args:
        api_response: Raw API response

    Returns:
        LLMTokenUsage with prompt and completion tokens
    """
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
    """Create a conversation message from LLM interaction.

    Args:
        user_prompt: User's prompt text
        llm_response_text: LLM's response text
        token_usage: Token usage stats
        processing_time_seconds: Processing time

    Returns:
        ConversationMessage instance
    """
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
    """Create updated conversation with new message.

    Args:
        conversation: Existing conversation
        message: New message to add

    Returns:
        New Conversation instance with updated totals
    """
    new_processing_time = (
        conversation.total_processing_time_seconds + message.processing_time_seconds
    )
    new_prompt_tokens = (
        conversation.total_token_usage["prompt_tokens"]
        + message.token_usage["prompt_tokens"]
    )
    new_completion_tokens = (
        conversation.total_token_usage["completion_tokens"]
        + message.token_usage["completion_tokens"]
    )

    return Conversation(
        job_id=conversation.job_id,
        messages=[*conversation.messages, message],
        total_processing_time_seconds=new_processing_time,
        total_token_usage={
            "prompt_tokens": new_prompt_tokens,
            "completion_tokens": new_completion_tokens
        }
    )


def save_extracted_result(
    s3_service: S3Service,
    bucket_name: str,
    job_id: str,
    extracted_data: dict
) -> str:
    """Save extracted data to S3.

    Args:
        s3_service: S3 service instance
        bucket_name: S3 bucket name
        job_id: Job identifier
        extracted_data: Extracted data dict

    Returns:
        S3 key where result was saved
    """
    result_s3_key = f"results/{job_id}/extracted-data.json"
    result_json = json.dumps(extracted_data, indent=2)
    s3_service.upload(bucket=bucket_name, key=result_s3_key, content=result_json)
    return result_s3_key


def save_conversation(
    s3_service: S3Service,
    bucket_name: str,
    job_id: str,
    conversation: Conversation
) -> str:
    """Save conversation to S3.

    Args:
        s3_service: S3 service instance
        bucket_name: S3 bucket name
        job_id: Job identifier
        conversation: Conversation to save

    Returns:
        S3 key where conversation was saved
    """
    key = f"conversations/{job_id}/conversation.json"
    s3_service.upload(
        bucket=bucket_name,
        key=key,
        content=conversation.model_dump_json()
    )
    return key


def get_markdown_content_key(event: dict) -> str:
    """Get S3 key for markdown content based on input type.

    Args:
        event: Lambda event with file type detection

    Returns:
        S3 key for markdown content
    """
    file_type_detection = event['fileTypeDetection']
    file_type = file_type_detection['inputType']

    if file_type in (DocumentInputType.XLSX, DocumentInputType.XLS):
        return event['xls2MarkdownResult']['s3_markdown_key']

    return event['ocrResult']['s3_raw_result_key']


def clean_and_parse_response(llm_response_text: str) -> dict:
    """Clean markdown formatting and parse JSON response.

    Args:
        llm_response_text: Raw LLM response text

    Returns:
        Parsed JSON as dict

    Raises:
        Exception: If JSON is invalid
    """
    cleaned_response = _clean_markdown_json(llm_response_text)
    validate_json(cleaned_response)
    return json.loads(cleaned_response)
