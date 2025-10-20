"""Unit tests for LLM Task Lambda."""

import json
import pytest
from unittest.mock import Mock, patch, MagicMock


@pytest.fixture
def mock_env(monkeypatch):
    """Set up environment variables for tests."""
    monkeypatch.setenv("BUCKET_NAME", "test-bucket")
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

    # Store original download behavior
    original_download = mock_s3.download

    # Extend download to handle sessions
    def download_side_effect(bucket, key):
        if "sessions" in key:
            # Session doesn't exist yet
            raise ClientError({"Error": {"Code": "NoSuchKey"}}, "GetObject")
        # For other downloads, use original behavior
        return original_download.return_value if hasattr(original_download, 'return_value') else original_download(bucket, key)

    mock_s3.download.side_effect = download_side_effect

    yield mock_s3

    # Reset to original
    mock_s3.download.side_effect = None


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
        bucket='test-bucket',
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
    assert extracted_data_upload[1]['bucket'] == 'test-bucket'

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
    """Test system prompt without retry context."""
    from src.lambdas.llm_task.handler import build_system_prompt

    schema = {"type": "object", "properties": {"name": {"type": "string"}}}

    prompt = build_system_prompt(schema, retry_count=0, validation_errors=[])

    assert "JSON Schema" in prompt or "JSON" in prompt
    assert "RETRY" not in prompt
    assert json.dumps(schema) in prompt or '"name"' in prompt


def test_build_system_prompt_with_retry(mock_env):
    """Test system prompt includes validation errors on retry."""
    from src.lambdas.llm_task.handler import build_system_prompt

    schema = {"type": "object"}
    errors = [
        {"path": "$.name", "message": "Missing required field"},
        {"path": "$.email", "message": "'invalid' is not a valid email"}
    ]

    prompt = build_system_prompt(schema, retry_count=1, validation_errors=errors)

    assert "RETRY ATTEMPT 1" in prompt or "Attempt 2/3" in prompt or "RETRY" in prompt
    assert "$.name" in prompt
    assert "Missing required field" in prompt
    assert "$.email" in prompt


def test_build_system_prompt_limits_validation_errors(mock_env):
    """Test system prompt limits validation errors to 5 with truncation message."""
    from src.lambdas.llm_task.handler import build_system_prompt

    schema = {"type": "object"}
    errors = [
        {"path": f"$.field{i}", "message": f"Error {i}"}
        for i in range(10)
    ]

    prompt = build_system_prompt(schema, retry_count=1, validation_errors=errors)

    # Should include first 5 errors
    assert "$.field0" in prompt
    assert "$.field4" in prompt

    # Should NOT include errors 5-9 in detail
    assert "$.field9" not in prompt

    # Should show truncation message
    assert "5 more" in prompt or "more errors" in prompt


def test_lambda_handler_accepts_retry_params(mock_env, mock_aws_services, mock_gemini_api, mock_session_s3, sample_ocr_s3_data, sample_llm_response):
    """Test handler accepts retryCount and validationErrors."""
    from src.lambdas.llm_task.handler import lambda_handler

    event = {
        "jobId": "test123",
        "schema": {"type": "object", "properties": {"name": {"type": "string"}}},
        "ocrResult": {
            "s3_raw_result_key": "ocr/test123/raw-ocr.json"
        },
        "retryCount": 1,
        "validationErrors": [
            {"path": "$.name", "message": "Missing required field"}
        ]
    }

    # Mock S3 and Gemini
    mock_aws_services['s3'].download.return_value = json.dumps(sample_ocr_s3_data)
    mock_gemini_api.return_value = sample_llm_response

    result = lambda_handler(event, None)

    # Handler should not crash with retry params
    assert "job_id" in result
    assert "s3_result_key" in result


def test_lambda_handler_uses_build_system_prompt_on_retry(mock_env, mock_aws_services, mock_gemini_api, mock_session_s3, sample_ocr_s3_data, sample_llm_response):
    """Test handler calls build_system_prompt with retry context."""
    from src.lambdas.llm_task.handler import lambda_handler

    event = {
        "jobId": "test123",
        "schema": {"type": "object"},
        "ocrResult": {"s3_raw_result_key": "ocr/test123/raw-ocr.json"},
        "retryCount": 1,
        "validationErrors": [{"path": "$.name", "message": "Error"}]
    }

    # Mock S3 and Gemini
    mock_aws_services['s3'].download.return_value = json.dumps(sample_ocr_s3_data)
    mock_gemini_api.return_value = sample_llm_response

    with patch('src.lambdas.llm_task.handler.build_system_prompt') as mock_prompt:
        mock_prompt.return_value = "Mocked prompt"

        lambda_handler(event, None)

        # Verify build_system_prompt was called with retry context
        mock_prompt.assert_called_once_with(
            event["schema"],
            1,
            [{"path": "$.name", "message": "Error"}]
        )


def test_update_conversation_session_creates_new(mock_env):
    """Test creating new conversation session."""
    from src.lambdas.llm_task.handler import update_conversation_session
    from botocore.exceptions import ClientError

    # Mock module-level s3_service
    mock_s3_service = Mock()
    mock_s3_service.download.side_effect = ClientError(
        {"Error": {"Code": "NoSuchKey"}}, "GetObject"
    )

    job_id = "test123"
    schema = {"type": "object"}
    attempt_number = 1
    system_prompt = "You are an expert"
    user_prompt = "Extract from: Doc text"
    response = {"name": "John"}
    token_usage = {"prompt_tokens": 100, "completion_tokens": 50}
    processing_time = 5.2

    with patch('src.lambdas.llm_task.handler.s3_service', mock_s3_service):
        s3_key = update_conversation_session(
            job_id, schema, attempt_number,
            system_prompt, user_prompt, response,
            token_usage, processing_time
        )

    assert s3_key == f"sessions/{job_id}/conversation.json"

    # Verify S3 upload was called
    mock_s3_service.upload.assert_called_once()
    call_args = mock_s3_service.upload.call_args

    # Parse uploaded JSON
    uploaded_data = json.loads(call_args[1]['content'])

    assert uploaded_data["jobId"] == job_id
    assert uploaded_data["schema"] == schema
    assert len(uploaded_data["attempts"]) == 1
    assert uploaded_data["attempts"][0]["attemptNumber"] == 1
    assert uploaded_data["attempts"][0]["systemPrompt"] == system_prompt
    assert uploaded_data["attempts"][0]["userPrompt"] == user_prompt
    assert uploaded_data["totalTokenUsage"]["prompt_tokens"] == 100


def test_update_conversation_session_appends(mock_env):
    """Test appending to existing conversation session."""
    from src.lambdas.llm_task.handler import update_conversation_session

    # Mock existing session with 1 attempt
    existing_session = {
        "jobId": "test123",
        "schema": {"type": "object"},
        "attempts": [{
            "attemptNumber": 1,
            "timestamp": "2025-10-18T10:00:00Z",
            "systemPrompt": "Prompt 1",
            "userPrompt": "User 1",
            "response": {"v": 1},
            "tokenUsage": {"prompt_tokens": 100, "completion_tokens": 50},
            "processingTimeSeconds": 5.0
        }],
        "totalProcessingTimeSeconds": 5.0,
        "totalTokenUsage": {"prompt_tokens": 100, "completion_tokens": 50}
    }

    # Mock module-level s3_service
    mock_s3_service = Mock()
    mock_s3_service.download.return_value = json.dumps(existing_session)

    with patch('src.lambdas.llm_task.handler.s3_service', mock_s3_service):
        update_conversation_session(
            "test123", {"type": "object"}, 2,
            "Prompt 2", "User 2", {"v": 2},
            {"prompt_tokens": 120, "completion_tokens": 60},
            6.0
        )

    # Verify upload was called
    call_args = mock_s3_service.upload.call_args
    uploaded_data = json.loads(call_args[1]['content'])

    assert len(uploaded_data["attempts"]) == 2
    assert uploaded_data["attempts"][1]["attemptNumber"] == 2
    assert uploaded_data["totalProcessingTimeSeconds"] == 11.0
    assert uploaded_data["totalTokenUsage"]["prompt_tokens"] == 220
    assert uploaded_data["totalTokenUsage"]["completion_tokens"] == 110


def test_lambda_handler_updates_session(mock_env, mock_aws_services, mock_gemini_api):
    """Test handler updates conversation session in S3."""
    from src.lambdas.llm_task.handler import lambda_handler
    from botocore.exceptions import ClientError

    event = {
        "jobId": "test123",
        "schema": {"type": "object", "properties": {"name": {"type": "string"}}},
        "ocrResult": {"s3_raw_result_key": "ocr/test123/raw-ocr.json"},
        "retryCount": 0,
        "validationErrors": []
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
        elif "sessions" in key:
            # Session doesn't exist yet
            raise ClientError({"Error": {"Code": "NoSuchKey"}}, "GetObject")
        return ""

    mock_s3.download.side_effect = download_side_effect

    with patch('src.lambdas.llm_task.handler.s3_service', mock_s3):
        result = lambda_handler(event, None)

    # Verify session was uploaded to S3
    assert mock_s3.upload.call_count == 2  # OCR result + session

    # Find the session upload call (second one)
    session_call = [call for call in mock_s3.upload.call_args_list if 'sessions' in str(call)][0]
    session_content = session_call[1]['content']
    session_data = json.loads(session_content)

    assert session_data["jobId"] == "test123"
    assert len(session_data["attempts"]) == 1
    assert session_data["attempts"][0]["attemptNumber"] == 1

    # Verify result includes s3_session_key
    assert "s3_session_key" in result
    assert result["s3_session_key"] == "sessions/test123/conversation.json"
