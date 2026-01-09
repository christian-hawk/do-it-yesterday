import json
from botocore.exceptions import ClientError
import pytest
from unittest.mock import Mock

from src.lambdas.llm_task import llm_utils
from src.shared.models.session import Conversation, ConversationMessage
from src.shared.models import LLMTokenUsage


# --- validate_required ---
def test_validate_required_happy():
    llm_utils.validate_required("job-1", {"type": "object"}, "some/key")


@pytest.mark.parametrize(
    "job_id,schema,markdown_s3_key,expected",
    [
        ("", {"type": "object"}, "some/key", "jobId is required"),
        ("job-1", {}, "some/key", "schema is required"),
        ("job-1", {"type": "object"}, "", "Document markdown reference is required"),
    ],
)
def test_validate_required_errors(job_id, schema, markdown_s3_key, expected):
    with pytest.raises(ValueError) as e:
        llm_utils.validate_required(job_id, schema, markdown_s3_key)
    assert expected in str(e.value)


# --- get_input_content_key ---
def test_get_input_data_content_key_exists():
    assert hasattr(llm_utils, "get_input_content_key")

imput_llm_event = {"inputS3Key": "some/key"}

def test_get_input_data_content_key_returns_key():
    result = llm_utils.get_input_content_key(imput_llm_event)
    assert result == "some/key"

# --- get_input_dict ---
def test_get_input_dict_and_extract_markdown():
    mock_s3 = Mock()
    mock_s3.download.return_value = json.dumps({"input_data": "valid_data"})

    data = llm_utils.get_input_dict(mock_s3, "test-bucket", "some/key")
    assert data["input_data"] == "valid_data"

    mock_s3.download.assert_called_once_with(bucket="test-bucket", key="some/key")


def test_get_input_dict_propagates_client_error():
    mock_s3 = Mock()
    mock_s3.download.side_effect = ClientError({"Error": {"Code": "AccessDenied"}}, "GetObject")

    with pytest.raises(ClientError):
        llm_utils.get_input_dict(mock_s3, "test-bucket", "k")


# --- load_or_init_conversation ---
def test_load_or_init_conversation_existing():
    conv = Conversation(
        job_id="job-1",
        messages=[
            ConversationMessage(
                user="u",
                model="m",
                processing_time_seconds=1.0,
                token_usage={"prompt_tokens": 1, "completion_tokens": 2},
            )
        ],
        total_processing_time_seconds=1.0,
        total_token_usage={"prompt_tokens": 1, "completion_tokens": 2},
    )

    mock_s3 = Mock()
    mock_s3.download.return_value = conv.model_dump_json()

    out = llm_utils.load_or_init_conversation(mock_s3, "test-bucket", "job-1")
    assert out.job_id == "job-1"
    assert len(out.messages) == 1

    mock_s3.download.assert_called_once_with(
        bucket="test-bucket",
        key="conversations/job-1/conversation.json"
    )


def test_load_or_init_conversation_no_such_key():
    mock_s3 = Mock()
    mock_s3.download.side_effect = ClientError({"Error": {"Code": "NoSuchKey"}}, "GetObject")

    out = llm_utils.load_or_init_conversation(mock_s3, "test-bucket", "job-x")
    assert out.job_id == "job-x"
    assert out.messages == []

# --- build_system_prompt ---
def test_build_system_prompt_exists():
    assert hasattr(llm_utils, "build_system_prompt")

def test_build_system_prompt_returns_prompt():
    valid_schema = {"type": "object", "properties": {"name": {"type": "string"}}}
    prompt_template = "Valid prompt template"

    system_prompt = llm_utils.build_system_prompt(prompt_template, valid_schema)

    assert prompt_template in system_prompt
    assert json.dumps(valid_schema, indent=2) in system_prompt


# --- build_contents ---
def test_build_contents_from_conversation():
    conv = Conversation(
        job_id="job-1",
        messages=[
            ConversationMessage(
                user="u1",
                model="m1",
                processing_time_seconds=0.5,
                token_usage={"prompt_tokens": 1, "completion_tokens": 1},
            )
        ],
        total_processing_time_seconds=0.5,
        total_token_usage={"prompt_tokens": 1, "completion_tokens": 1},
    )
    contents = llm_utils.build_contents(conv, "u2")
    assert [c.get("role") for c in contents] == ["user", "model", "user"]
    assert contents[-1]["parts"][0]["text"] == "u2"


# --- build_payload ---
def test_build_payload_shape():
    payload = llm_utils.build_payload(
        "sys",
        [{"role": "user", "parts": [{"text": "hi"}]}],
        gemini_seed=12345
    )
    assert "system_instruction" in payload
    assert "contents" in payload and len(payload["contents"]) == 1
    assert payload["generationConfig"]["responseMimeType"] == "application/json"
    assert payload["generationConfig"]["seed"] == 12345


# --- call_gemini ---
class _Resp:
    def __init__(self, status_code=200, data=None):
        self.status_code = status_code
        self._data = data or {}

    def json(self):
        return self._data


def test_call_gemini_ok(monkeypatch):
    def fake_post(*args, **kwargs):
        return _Resp(200, {"ok": True})

    monkeypatch.setattr("src.lambdas.llm_task.llm_utils.requests.post", fake_post)
    out = llm_utils.call_gemini({}, "http://api.example.com", "test-key", ssl_verify=True)
    assert out == {"ok": True}


def test_call_gemini_error(monkeypatch):
    def fake_post(*args, **kwargs):
        return _Resp(500, {"err": True})

    monkeypatch.setattr("src.lambdas.llm_task.llm_utils.requests.post", fake_post)
    with pytest.raises(Exception):
        llm_utils.call_gemini({}, "http://api.example.com", "test-key")


# --- get_llm_response_text ---
def test_get_llm_response_text_ok():
    resp = {"candidates": [{"content": {"parts": [{"text": "{}"}]}}]}
    txt = llm_utils.get_llm_response_text(resp)
    assert txt == "{}"


def test_get_llm_response_text_bad_shape():
    with pytest.raises(Exception):
        llm_utils.get_llm_response_text({})


# --- _clean_markdown_json + validate_json ---
def test_validate_json_after_clean_ok():
    raw = """```json\n{"a":1}\n```"""
    cleaned = llm_utils._clean_markdown_json(raw)
    llm_utils.validate_json(cleaned)  # should not raise


def test_validate_json_raises_on_invalid():
    with pytest.raises(Exception):
        llm_utils.validate_json("not-json")


# --- parse_usage ---
def test_parse_usage_full():
    usage = llm_utils.parse_usage({"usageMetadata": {"promptTokenCount": 3, "candidatesTokenCount": 7}})
    assert usage.prompt_tokens == 3 and usage.completion_tokens == 7


def test_parse_usage_missing():
    usage = llm_utils.parse_usage({})
    assert usage.prompt_tokens == 0 and usage.completion_tokens == 0


# --- make_conversation_message / make_updated_conversation ---
def test_make_conversation_message_and_update_conversation():
    msg = llm_utils.make_conversation_message(
        user_prompt="u",
        llm_response_text="m",
        token_usage=LLMTokenUsage(prompt_tokens=2, completion_tokens=5),
        processing_time_seconds=1.2,
    )
    assert msg.user == "u" and msg.model == "m"
    assert msg.token_usage["prompt_tokens"] == 2
    assert msg.processing_time_seconds == 1.2

    conv0 = Conversation(
        job_id="job-1",
        messages=[],
        total_processing_time_seconds=0.0,
        total_token_usage={"prompt_tokens": 0, "completion_tokens": 0},
    )

    conv1 = llm_utils.make_updated_conversation(conv0, msg)
    assert conv1 is not conv0
    assert len(conv1.messages) == 1
    assert conv1.total_processing_time_seconds == 1.2
    assert conv1.total_token_usage["prompt_tokens"] == 2
    assert conv1.total_token_usage["completion_tokens"] == 5


# --- clean_and_parse_response ---
def test_clean_and_parse_response_ok():
    raw = """```json\n{"name": "John"}\n```"""
    result = llm_utils.clean_and_parse_response(raw)
    assert result == {"name": "John"}


def test_clean_and_parse_response_invalid():
    with pytest.raises(Exception):
        llm_utils.clean_and_parse_response("not valid json")
