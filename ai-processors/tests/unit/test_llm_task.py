"""Unit tests for LLM Task Lambda."""

import json
import pytest
from unittest.mock import Mock, patch, MagicMock
import os


@pytest.fixture
def mock_env(monkeypatch):
    """Set up environment variables for tests."""
    monkeypatch.setenv("AWS_REGION", "us-east-1")
    monkeypatch.setenv("AWS_ENDPOINT_URL", "http://localhost:4566")
    monkeypatch.setenv("GEMINI_API_KEY", "test-api-key")


@pytest.fixture
def mock_aws_services():
    """Mock AWS services in the handler module."""
    with patch('src.lambdas.llm_task.handler.s3_service') as mock_s3:
        yield {'s3': mock_s3}


@pytest.fixture
def mock_gemini_api():
    """Mock Gemini REST API requests."""
    with patch('src.lambdas.llm_task.handler.requests.post') as mock_post:
        yield mock_post


@pytest.fixture
def mock_session_s3(mock_aws_services):
    """Mock module-level s3_service for session tracking.

    This fixture extends mock_aws_services['s3'] to handle session downloads.
    """
    from botocore.exceptions import ClientError

    # Get the existing S3 mock from mock_aws_services
    mock_s3 = mock_aws_services['s3']

    # Store original download side_effect
    original_side_effect = mock_s3.download.side_effect

    # Extend download to handle sessions and conversations
    def download_side_effect(bucket, key):
        if "sessions" in key or "conversations" in key:
            # Session/conversation doesn't exist yet (first attempt)
            raise ClientError({"Error": {"Code": "NoSuchKey"}}, "GetObject")
        # For other downloads (OCR data), use original behavior
        if original_side_effect:
            return original_side_effect(bucket, key)
        return mock_s3.download.return_value if hasattr(mock_s3.download, 'return_value') else ""

    mock_s3.download.side_effect = download_side_effect

    yield mock_s3

    # Reset to original side_effect
    mock_s3.download.side_effect = original_side_effect


@pytest.fixture
def sample_ocr_s3_data():
    """Sample OCR data from S3 (Textract response + markdown_text)."""
    return {
        'Blocks': [
            {'BlockType': 'LINE', 'Text': 'John Doe', 'Confidence': 99.0},
            {'BlockType': 'LINE', 'Text': 'Age: 30', 'Confidence': 98.0}
        ],
        'markdown_text': '# John Doe\n\n**Age:** 30'
    }


@pytest.fixture
def sample_llm_response():
    """Sample Gemini REST API response."""
    mock_response = Mock()
    mock_response.status_code = 200
    mock_response.json.return_value = {
        'candidates': [{
            'content': {
                'parts': [{'text': '{"name": "John Doe", "age": 30}'}]
            }
        }],
        'usageMetadata': {
            'promptTokenCount': 150,
            'candidatesTokenCount': 20
        }
    }
    return mock_response


@pytest.fixture
def step_functions_event():
    """Sample Step Functions input event."""
    return {
        'jobId': 'test-job-123',
        'schema': {
            'name': {'type': 'string'},
            'age': {'type': 'number'}
        },
        'fileTypeDetection': {
            'inputType': 'PDF'
        },
        'ocrResult': {
            'job_id': 'test-job-123',
            'confidence': 98.5,
            's3_raw_result_key': 'ocr-results/test-job-123/textract-raw.json',
            'ocr_processing_time_seconds': 2.5
        }
    }


def test_llm_reads_ocr_markdown_from_s3(mock_env, mock_aws_services, mock_gemini_api, mock_session_s3, sample_ocr_s3_data, sample_llm_response, step_functions_event):
    """Test that LLM reads OCR markdown_text from S3."""
    from src.lambdas.llm_task.handler import lambda_handler

    # Mock S3 download to return OCR data with markdown_text
    mock_aws_services['s3'].download.return_value = json.dumps(sample_ocr_s3_data)
    mock_gemini_api.return_value = sample_llm_response

    lambda_handler(step_functions_event, {})

    # Verify S3 download was called for OCR data (also calls for session)
    mock_aws_services['s3'].download.assert_any_call(
        bucket=os.environ.get('BUCKET_NAME'),
        key='ocr-results/test-job-123/textract-raw.json'
    )


def test_llm_constructs_prompt_correctly(mock_env, mock_aws_services, mock_gemini_api, mock_session_s3, sample_ocr_s3_data, sample_llm_response, step_functions_event):
    """Test that prompt includes schema and markdown_text."""
    from src.lambdas.llm_task.handler import lambda_handler

    mock_aws_services['s3'].download.return_value = json.dumps(sample_ocr_s3_data)
    mock_gemini_api.return_value = sample_llm_response

    lambda_handler(step_functions_event, {})

    # Verify Gemini API was called with schema in system_instruction and markdown_text in user prompt
    assert mock_gemini_api.called
    call_kwargs = mock_gemini_api.call_args[1]
    request_payload = call_kwargs['json']

    # Check system instruction contains schema
    system_prompt = request_payload['system_instruction']['parts'][0]['text']
    assert '"name"' in system_prompt  # schema
    assert '"age"' in system_prompt  # schema
    assert 'Extract' in system_prompt or 'extract' in system_prompt  # instruction
    assert 'JSON' in system_prompt  # format instruction

    # Check user prompt contains markdown_text
    user_prompt = request_payload['contents'][0]['parts'][0]['text']
    assert '# John Doe' in user_prompt  # markdown_text
    assert '**Age:** 30' in user_prompt  # markdown_text


def test_llm_uses_markdown_text_field(mock_env, mock_aws_services, mock_gemini_api, mock_session_s3, sample_llm_response, step_functions_event):
    """Test that LLM correctly extracts markdown_text field from OCR data."""
    from src.lambdas.llm_task.handler import lambda_handler

    # OCR data with markdown_text
    ocr_data = {
        'Blocks': [],
        'markdown_text': '# Invoice\n\n| Item | Price |\n|------|-------|\n| Product A | $100 |\n| Product B | $200 |\n\n**Total:** $300'
    }
    mock_aws_services['s3'].download.return_value = json.dumps(ocr_data)
    mock_gemini_api.return_value = sample_llm_response

    lambda_handler(step_functions_event, {})

    # Verify Gemini API was called with markdown table in user prompt
    call_kwargs = mock_gemini_api.call_args[1]
    request_payload = call_kwargs['json']
    user_prompt = request_payload['contents'][0]['parts'][0]['text']

    # Verify markdown formatting is preserved
    assert '# Invoice' in user_prompt
    assert '| Item | Price |' in user_prompt
    assert '**Total:**' in user_prompt


def test_llm_fails_if_markdown_text_missing(mock_env, mock_aws_services, mock_gemini_api, step_functions_event):
    """Test that LLM raises exception if markdown_text is missing from OCR data."""
    from src.lambdas.llm_task.handler import lambda_handler

    # OCR data WITHOUT markdown_text
    ocr_data = {
        'Blocks': [],
        'raw_text': 'Old format'  # Wrong field name
    }
    mock_aws_services['s3'].download.return_value = json.dumps(ocr_data)

    # Should raise KeyError when trying to access markdown_text
    with pytest.raises(KeyError):
        lambda_handler(step_functions_event, {})


def test_llm_saves_extracted_json_to_s3(mock_env, mock_aws_services, mock_gemini_api, mock_session_s3, sample_ocr_s3_data, sample_llm_response, step_functions_event):
    """Test that extracted JSON is saved to S3."""
    from src.lambdas.llm_task.handler import lambda_handler

    mock_aws_services['s3'].download.return_value = json.dumps(sample_ocr_s3_data)
    mock_gemini_api.return_value = sample_llm_response

    lambda_handler(step_functions_event, {})

    # Verify S3 upload was called for extracted data (also uploads session)
    upload_calls = mock_aws_services['s3'].upload.call_args_list

    # Find the extracted data upload (not the session upload)
    extracted_data_upload = None
    for call in upload_calls:
        if call[1]['key'] == 'results/test-job-123/extracted-data.json':
            extracted_data_upload = call
            break

    assert extracted_data_upload is not None, "Extracted data upload not found"

    # Verify S3 key format: results/{jobId}/extracted-data.json
    assert extracted_data_upload[1]['bucket'] == os.environ.get('BUCKET_NAME')

    # Verify content is the extracted JSON
    uploaded_json = json.loads(extracted_data_upload[1]['content'])
    assert uploaded_json == {"name": "John Doe", "age": 30}


def test_llm_tracks_token_usage(mock_env, mock_aws_services, mock_gemini_api, mock_session_s3, sample_ocr_s3_data, sample_llm_response, step_functions_event):
    """Test that token usage is correctly tracked from Gemini response."""
    from src.lambdas.llm_task.handler import lambda_handler

    mock_aws_services['s3'].download.return_value = json.dumps(sample_ocr_s3_data)
    mock_gemini_api.return_value = sample_llm_response

    response = lambda_handler(step_functions_event, {})

    # Verify token usage is in response
    assert 'token_usage' in response
    assert response['token_usage']['prompt_tokens'] == 150
    assert response['token_usage']['completion_tokens'] == 20


def test_llm_result_does_not_contain_extracted_data(mock_env, mock_aws_services, mock_gemini_api, mock_session_s3, sample_ocr_s3_data, sample_llm_response, step_functions_event):
    """Test that LLMResult return value does NOT include extracted_data (only S3 reference)."""
    from src.lambdas.llm_task.handler import lambda_handler

    mock_aws_services['s3'].download.return_value = json.dumps(sample_ocr_s3_data)
    mock_gemini_api.return_value = sample_llm_response

    response = lambda_handler(step_functions_event, {})

    # Spec: Return must NOT include extracted_data (avoid Step Functions payload limit)
    assert 'extracted_data' not in response
    assert 's3_result_key' in response
    assert response['s3_result_key'] == 'results/test-job-123/extracted-data.json'
    assert response['job_id'] == 'test-job-123'


def test_llm_includes_processing_time(mock_env, mock_aws_services, mock_gemini_api, mock_session_s3, sample_ocr_s3_data, sample_llm_response, step_functions_event):
    """Test that LLM result includes processing time metric."""
    from src.lambdas.llm_task.handler import lambda_handler

    mock_aws_services['s3'].download.return_value = json.dumps(sample_ocr_s3_data)
    mock_gemini_api.return_value = sample_llm_response

    response = lambda_handler(step_functions_event, {})

    assert 'llm_processing_time_seconds' in response
    assert response['llm_processing_time_seconds'] > 0


def test_llm_error_handling_invalid_json_response(mock_env, mock_aws_services, mock_gemini_api, sample_ocr_s3_data, step_functions_event):
    """Test that invalid JSON response from LLM raises exception."""
    from src.lambdas.llm_task.handler import lambda_handler

    mock_aws_services['s3'].download.return_value = json.dumps(sample_ocr_s3_data)

    # Mock LLM returning invalid JSON
    mock_response = Mock()
    mock_response.status_code = 200
    mock_response.json.return_value = {
        'candidates': [{
            'content': {
                'parts': [{'text': 'This is not valid JSON!'}]
            }
        }],
        'usageMetadata': {'promptTokenCount': 100, 'candidatesTokenCount': 10}
    }
    mock_gemini_api.return_value = mock_response

    # Should raise exception so Step Functions can catch it
    with pytest.raises(Exception):
        lambda_handler(step_functions_event, {})


def test_llm_error_handling_gemini_api_error(mock_env, mock_aws_services, mock_gemini_api, sample_ocr_s3_data, step_functions_event):
    """Test that Gemini API errors are properly handled and raised."""
    from src.lambdas.llm_task.handler import lambda_handler

    mock_aws_services['s3'].download.return_value = json.dumps(sample_ocr_s3_data)

    # Simulate Gemini API HTTP error
    mock_response = Mock()
    mock_response.status_code = 429
    mock_response.text = "API rate limit exceeded"
    mock_gemini_api.return_value = mock_response

    # Should raise exception so Step Functions can catch it
    with pytest.raises(Exception):
        lambda_handler(step_functions_event, {})


def test_build_system_prompt_no_retry(mock_env):
    """Test system prompt contains schema and instructions."""
    from src.lambdas.llm_task.handler import build_system_prompt

    schema = {"type": "object", "properties": {"name": {"type": "string"}}}

    prompt = build_system_prompt(schema)

    assert "JSON Schema" in prompt
    assert json.dumps(schema, indent=2) in prompt
    assert "expert data extraction" in prompt.lower()


def test_build_user_prompt_no_retry(mock_env):
    """Test user prompt without retry contains document."""
    from src.lambdas.llm_task.handler import build_user_prompt

    markdown_text = "# Test Document\nSome content"

    prompt = build_user_prompt(markdown_text, retry_count=0)

    assert "<Document>" in prompt
    assert markdown_text in prompt
    assert "RETRY" not in prompt


def test_build_user_prompt_with_retry(mock_env):
    """Test user prompt includes validation errors on retry."""
    from src.lambdas.llm_task.handler import build_user_prompt

    markdown_text = "# Test Document"
    errors = [
        {"path": "$.name", "message": "Missing required field"},
        {"path": "$.email", "message": "'invalid' is not a valid email"}
    ]

    prompt = build_user_prompt(markdown_text, retry_count=1, validation_errors=errors)

    assert "RETRY ATTEMPT 1" in prompt
    assert "$.name" in prompt
    assert "Missing required field" in prompt
    assert "$.email" in prompt
    assert "<Document>" not in prompt


def test_lambda_handler_accepts_retry_params(mock_env, mock_aws_services, mock_gemini_api, mock_session_s3, sample_ocr_s3_data, sample_llm_response):
    """Test handler accepts retryCount and validationResult.errors."""
    from src.lambdas.llm_task.handler import lambda_handler

    event = {
        "jobId": "test123",
        "schema": {"type": "object", "properties": {"name": {"type": "string"}}},
        "ocrResult": {
            "s3_raw_result_key": "ocr/test123/raw-ocr.json"
        },
        'fileTypeDetection': {
            'inputType': 'PDF'
        },
        "retryCount": 1,
        "validationResult": {
            "errors": [
                {"path": "$.name", "message": "Missing required field"}
            ]
        }
    }

    # Mock S3 and Gemini
    mock_aws_services['s3'].download.return_value = json.dumps(sample_ocr_s3_data)
    mock_gemini_api.return_value = sample_llm_response

    result = lambda_handler(event, None)

    # Handler should not crash with retry params
    assert "job_id" in result
    assert "s3_result_key" in result


def test_lambda_handler_uses_build_user_prompt_on_retry(mock_env, mock_aws_services, mock_gemini_api, mock_session_s3, sample_ocr_s3_data, sample_llm_response):
    """Test handler calls build_user_prompt with retry context."""
    from src.lambdas.llm_task.handler import lambda_handler

    event = {
        "jobId": "test123",
        "schema": {"type": "object"},
        "ocrResult": {"s3_raw_result_key": "ocr/test123/raw-ocr.json"},
        'fileTypeDetection': {
            'inputType': 'PDF'
        },
        "retryCount": 1,
        "validationResult": {
            "errors": [{"path": "$.name", "message": "Error"}]
        }
    }

    # Mock S3 and Gemini
    mock_aws_services['s3'].download.return_value = json.dumps(sample_ocr_s3_data)
    mock_gemini_api.return_value = sample_llm_response

    with patch('src.lambdas.llm_task.handler.build_user_prompt') as mock_user_prompt:
        mock_user_prompt.return_value = "Mocked user prompt"

        lambda_handler(event, None)

        # Verify build_user_prompt was called with retry context
        mock_user_prompt.assert_called_once_with(
            sample_ocr_s3_data['markdown_text'],
            1,
            [{"path": "$.name", "message": "Error"}]
        )


def test_lambda_handler_updates_session(mock_env, mock_aws_services, mock_gemini_api):
    """Test handler updates conversation session in S3."""
    from src.lambdas.llm_task.handler import lambda_handler
    from botocore.exceptions import ClientError

    event = {
        "jobId": "test123",
        "schema": {"type": "object", "properties": {"name": {"type": "string"}}},
        "ocrResult": {"s3_raw_result_key": "ocr/test123/raw-ocr.json"},
        'fileTypeDetection': {
            'inputType': 'PDF'
        },
        "retryCount": 0,
        "validationResult": {
            "errors": []
        },

    }

    # Mock Gemini API
    mock_response = Mock()
    mock_response.status_code = 200
    mock_response.json.return_value = {
        "candidates": [{
            "content": {
                "parts": [{"text": '{"name": "John Doe"}'}]
            }
        }],
        "usageMetadata": {
            "promptTokenCount": 100,
            "candidatesTokenCount": 50
        }
    }
    mock_gemini_api.return_value = mock_response

    # Mock module-level s3_service to handle both OCR download and session operations
    mock_s3 = Mock()

    def download_side_effect(bucket, key):
        if "ocr" in key:
            return '{"markdown_text": "Document markdown"}'
        elif "conversations" in key:
            # Conversation doesn't exist yet
            raise ClientError({"Error": {"Code": "NoSuchKey"}}, "GetObject")
        return ""

    mock_s3.download.side_effect = download_side_effect

    with patch('src.lambdas.llm_task.handler.s3_service', mock_s3):
        result = lambda_handler(event, None)

    # Verify conversation was uploaded to S3
    assert mock_s3.upload.call_count == 2  # OCR result + conversation

    # Find the conversation upload call (second one)
    conversation_call = [call for call in mock_s3.upload.call_args_list if 'conversations' in str(call)][0]
    conversation_content = conversation_call[1]['content']
    conversation_data = json.loads(conversation_content)

    assert conversation_data["job_id"] == "test123"
    assert len(conversation_data["messages"]) == 1
    assert conversation_data["messages"][0]["user"]
    assert conversation_data["messages"][0]["model"]
