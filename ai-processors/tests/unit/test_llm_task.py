"""Unit tests for LLM Task Lambda."""
from types import SimpleNamespace
from unittest.mock import ANY, Mock, patch

import pytest

from src.lambdas.llm_task.handler import lambda_handler
from src.shared.models import LLMTokenUsage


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
    with patch('src.lambdas.llm_task.llm_utils.requests.post') as mock_post:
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
        'inputS3Key': 'ocr-results/test-job-123/textract-raw.json',
        'fileTypeDetection': {
            'inputType': 'PDF'
        },
        'systemPromptTemplate': 'A valid system prompt template',
        'ocrResult': {
            'job_id': 'test-job-123',
            'confidence': 98.5,
            's3_raw_result_key': 'ocr-results/test-job-123/textract-raw.json',
            'ocr_processing_time_seconds': 2.5
        },
        'retryCount': 0
    }


@pytest.fixture
def mock_handler_deps():
    """Mock all handler dependencies. Tests can customize via returned namespace."""
    with patch('src.lambdas.llm_task.handler.validate_required') as validate_required, \
         patch('src.lambdas.llm_task.handler.get_input_dict') as get_input_dict, \
         patch('src.lambdas.llm_task.handler.get_input_content_key') as get_input_content_key, \
         patch('src.lambdas.llm_task.handler.load_or_init_conversation') as load_or_init_conversation, \
         patch('src.lambdas.llm_task.handler.build_system_prompt') as build_system_prompt, \
         patch('src.lambdas.llm_task.handler.build_user_prompt') as build_user_prompt, \
         patch('src.lambdas.llm_task.handler.build_contents') as build_contents, \
         patch('src.lambdas.llm_task.handler.build_payload') as build_payload, \
         patch('src.lambdas.llm_task.handler.call_gemini') as call_gemini, \
         patch('src.lambdas.llm_task.handler.get_llm_response_text') as get_llm_response_text, \
         patch('src.lambdas.llm_task.handler.make_conversation_message') as make_conversation_message, \
         patch('src.lambdas.llm_task.handler.clean_and_parse_response') as clean_and_parse_response, \
         patch('src.lambdas.llm_task.handler.parse_usage') as parse_usage, \
         patch('src.lambdas.llm_task.handler.save_extracted_result') as save_extracted_result, \
         patch('src.lambdas.llm_task.handler.make_updated_conversation') as make_updated_conversation, \
         patch('src.lambdas.llm_task.handler.save_conversation') as save_conversation, \
         patch('src.lambdas.llm_task.handler.LLMResult') as LLMResult:
        yield SimpleNamespace(
            validate_required=validate_required,
            get_input_dict=get_input_dict,
            get_input_content_key=get_input_content_key,
            load_or_init_conversation=load_or_init_conversation,
            build_system_prompt=build_system_prompt,
            build_user_prompt=build_user_prompt,
            build_contents=build_contents,
            build_payload=build_payload,
            call_gemini=call_gemini,
            get_llm_response_text=get_llm_response_text,
            make_conversation_message=make_conversation_message,
            clean_and_parse_response=clean_and_parse_response,
            parse_usage=parse_usage,
            save_extracted_result=save_extracted_result,
            make_updated_conversation=make_updated_conversation,
            save_conversation=save_conversation,
            LLMResult=LLMResult,
        )


def test_handler_calls_get_input_content_key(mock_handler_deps, step_functions_event):
    """Test that handler calls get_input_content_key with correct event param inputS3Key."""
    lambda_handler(step_functions_event, {})

    mock_handler_deps.get_input_content_key.assert_called_once_with(step_functions_event)

    

def test_handler_calls_validate_required_once(mock_handler_deps, step_functions_event):
    """Test that handler calls validate_required with correct event param inputS3Key."""
    mock_handler_deps.get_input_content_key.return_value = "any_s3_key"

    lambda_handler(step_functions_event, {})

    mock_handler_deps.validate_required.assert_called_once_with(
        step_functions_event['jobId'],
        step_functions_event['schema'],
        "any_s3_key"
    )

def test_handler_calls_get_input_dict_once(mock_handler_deps, step_functions_event):
    """Test that handler calls get_input_dict with correct event param inputS3Key."""
    mock_handler_deps.get_input_content_key.return_value = "any_s3_key"
    mock_bucket_name = Mock()
    mock_bucket_name.return_value = "any_bucket_name"
    with patch('src.lambdas.llm_task.handler.s3_service') as mock_s3_service,\
        patch('src.lambdas.llm_task.handler.BUCKET_NAME') as mock_bucket_name:

        lambda_handler(step_functions_event, {})

    mock_handler_deps.get_input_dict.assert_called_once_with(
        mock_s3_service,
        mock_bucket_name,
        "any_s3_key"
    )

def test_handler_calls_build_system_prompt_once(mock_handler_deps, step_functions_event):
    lambda_handler(step_functions_event, {})

    mock_handler_deps.build_system_prompt.assert_called_once_with(step_functions_event['systemPromptTemplate'], step_functions_event['schema'])

def test_handler_calls_build_user_prompt_once(mock_handler_deps, step_functions_event):
    step_funcions_event_copy = step_functions_event.copy()
    expected_retry_count = 1
    expected_validation_errors = ['valid errors']
    step_funcions_event_copy['retryCount'] = 1
    step_funcions_event_copy['validationResult'] = {
        'errors': expected_validation_errors
    }
    exptected_input_data = 'valid_input_data'
    mock_handler_deps.get_input_dict.return_value = {
        'input_data': exptected_input_data
    }

    lambda_handler(step_funcions_event_copy, {})

    mock_handler_deps.build_user_prompt.assert_called_once_with(
        exptected_input_data,
        expected_retry_count,
        expected_validation_errors
    )

def test_handler_calls_load_or_init_conversation_once(mock_handler_deps, step_functions_event):

    mock_s3_service = Mock()
    mock_bucket_name = Mock()
    mock_bucket_name.return_value = 'any_bucket_name'
    with patch('src.lambdas.llm_task.handler.s3_service') as mock_s3_service, \
        patch('src.lambdas.llm_task.handler.BUCKET_NAME') as mock_bucket_name:

        lambda_handler(step_functions_event, {})

    mock_handler_deps.load_or_init_conversation.assert_called_once_with(
        mock_s3_service,
        mock_bucket_name,
        step_functions_event['jobId']
    )

def test_handler_calls_build_contents_once(mock_handler_deps, step_functions_event):
    
    mock_handler_deps.load_or_init_conversation.return_value = 'valid conversation'

    mock_handler_deps.build_user_prompt.return_value = 'valid user prompt'

    lambda_handler(step_functions_event, {})

    mock_handler_deps.build_contents.assert_called_once_with(
        'valid conversation',
        'valid user prompt'
    )

def test_handler_calls_build_payload_once(mock_handler_deps, step_functions_event):
    expected_system_prompt = 'valid system prompt'
    expected_contents = 'valid contents'
    expected_gemini_seed = 'valid seed'
    mock_handler_deps.build_system_prompt.return_value = expected_system_prompt
    mock_handler_deps.build_contents.return_value = expected_contents 

    with patch('src.lambdas.llm_task.handler.GEMINI_SEED', expected_gemini_seed):
        lambda_handler(step_functions_event, {})

        mock_handler_deps.build_payload.assert_called_once_with(
            expected_system_prompt,
            expected_contents,
            expected_gemini_seed
        )

def test_handler_calls_call_gemini_once(mock_handler_deps, step_functions_event):
    expected_payload = 'valid payload'
    expected_api_url = 'valid api url'
    expected_api_key = 'valid api key'
    expected_ssl_verify = True

    mock_handler_deps.build_payload.return_value = expected_payload

    with patch('src.lambdas.llm_task.handler.GEMINI_API_URL', expected_api_url), \
        patch('src.lambdas.llm_task.handler.GEMINI_API_KEY', expected_api_key), \
        patch('src.lambdas.llm_task.handler.GEMINI_SSL_VERIFY', expected_ssl_verify):
    
    

    
        lambda_handler(step_functions_event, {})

        mock_handler_deps.call_gemini.assert_called_once_with(
            expected_payload,
            expected_api_url,
            expected_api_key,
            expected_ssl_verify
        )

def test_handler_calls_get_llm_response_text_once(mock_handler_deps, step_functions_event):
    expected_api_response = 'valid api response'
    mock_handler_deps.call_gemini.return_value = expected_api_response

    lambda_handler(step_functions_event, {})

    mock_handler_deps.get_llm_response_text.assert_called_once_with(expected_api_response)

def test_hanlder_calls_clean_and_parse_response_once(mock_handler_deps, step_functions_event):
    expected_llm_response_text = 'valid llm response text'
    mock_handler_deps.call_gemini.return_value = expected_llm_response_text

    lambda_handler(step_functions_event, {})

    mock_handler_deps.clean_and_parse_response.assert_called_once_with(expected_llm_response_text)

def test_handler_calls_parse_usage_once(mock_handler_deps, step_functions_event):
    expected_api_response = 'valid api response'
    mock_handler_deps.call_gemini.return_value = expected_api_response

    lambda_handler(step_functions_event, {})

    mock_handler_deps.parse_usage.assert_called_once_with(expected_api_response)

def test_handler_calls_save_extracted_result_once(mock_handler_deps, step_functions_event):
    expected_extracted_data = 'valid extracted data'
    mock_handler_deps.get_llm_response_text.return_value = expected_extracted_data

    mock_s3_service = Mock()
    mock_bucket_name = Mock()
    mock_bucket_name.return_value = 'any_bucket_name'
    with patch('src.lambdas.llm_task.handler.s3_service') as mock_s3_service, \
        patch('src.lambdas.llm_task.handler.BUCKET_NAME') as mock_bucket_name:
        
        lambda_handler(step_functions_event, {})

    mock_handler_deps.save_extracted_result.assert_called_once_with(
        mock_s3_service, 
        mock_bucket_name, 
        step_functions_event['jobId'], 
        expected_extracted_data
        )

def test_handler_calls_make_conversation_message_once(mock_handler_deps, step_functions_event):
    expected_user_prompt = 'valid user prompt'
    expected_llm_response_text = 'valid llm response text'
    expected_token_usage = LLMTokenUsage(prompt_tokens=100, completion_tokens=200)
    mock_handler_deps.build_user_prompt.return_value = expected_user_prompt
    mock_handler_deps.get_llm_response_text.return_value = expected_llm_response_text
    mock_handler_deps.parse_usage.return_value = expected_token_usage
    mock_handler_deps.get_llm_response_text.return_value = expected_llm_response_text
    mock_handler_deps.make_conversation_message.return_value = 'expected_conversation_message'

    mock_llm_token_usage = Mock()
    mock_llm_token_usage.return_value = LLMTokenUsage(prompt_tokens=100, completion_tokens=200)
   
    with patch('src.lambdas.llm_task.handler.LLMTokenUsage', mock_llm_token_usage):
        lambda_handler(step_functions_event, {})

        mock_handler_deps.make_conversation_message.assert_called_once_with(
            expected_user_prompt,
            expected_llm_response_text,
            mock_llm_token_usage.return_value,
            ANY
        )
def test_handler_calls_LLMResult_once(mock_handler_deps, step_functions_event):
    expected_retry_count = step_functions_event['retryCount']
    expected_s3_result_key = 'any_s3_result_key'
    expected_s3_conversation_key = 'any_s3_conversation_key'
    expected_llm_processing_time_seconds = ANY
    mock_handler_deps.save_extracted_result.return_value = 'any_s3_result_key'
    mock_handler_deps.save_conversation.return_value = 'any_s3_conversation_key'

    mock_total_token_token_usage = Mock()

    expected_total_token_usage = LLMTokenUsage(prompt_tokens=100, completion_tokens=200)
    mock_total_token_token_usage.return_value = expected_total_token_usage

    mock_llm_result = Mock()

    with patch('src.lambdas.llm_task.handler.LLMTokenUsage', mock_total_token_token_usage), \
        patch('src.lambdas.llm_task.handler.LLMResult') as mock_llm_result:
        lambda_handler(step_functions_event, {})

        mock_llm_result.assert_called_once_with(
            job_id=step_functions_event['jobId'],
            s3_result_key=expected_s3_result_key,
            s3_conversation_key=expected_s3_conversation_key,
            llm_processing_time_seconds=expected_llm_processing_time_seconds,
            token_usage=expected_total_token_usage,
            retry_count=expected_retry_count
        )

