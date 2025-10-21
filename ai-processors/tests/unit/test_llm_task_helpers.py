import json
from botocore.exceptions import ClientError
import pytest

from src.lambdas.llm_task import handler
from src.shared.models.session import Conversation, ConversationMessage
from src.shared.models import LLMTokenUsage


# --- validate_required ---
def test_validate_required_happy():
    handler.validate_required("job-1", {"type": "object"}, {"s3_raw_result_key": "k"})


@pytest.mark.parametrize(
    "job_id,schema,ocr_result,expected",
    [
        ("", {"type": "object"}, {"s3_raw_result_key": "k"}, "jobId is required"),
        ("job-1", {}, {"s3_raw_result_key": "k"}, "schema is required"),
        ("job-1", {"type": "object"}, {}, "Document reference is required"),
    ],
)
def test_validate_required_errors(job_id, schema, ocr_result, expected):
    with pytest.raises(ValueError) as e:
        handler.validate_required(job_id, schema, ocr_result)
    assert expected in str(e.value)


# --- get_ocr_data & extract_markdown ---
def test_get_ocr_data_and_extract_markdown(monkeypatch):
    def fake_download(bucket, key):
        return json.dumps({"markdown_text": "# doc"})

    monkeypatch.setattr(handler.s3_service, "download", fake_download)

    data = handler.get_ocr_data("some/key")
    assert data["markdown_text"] == "# doc"
    md = handler.extract_markdown(data)
    assert md == "# doc"


def test_extract_markdown_missing_key():
    with pytest.raises(KeyError):
        handler.extract_markdown({})


def test_get_ocr_data_propagates_client_error(monkeypatch):
    def boom(bucket, key):
        raise ClientError({"Error": {"Code": "AccessDenied"}}, "GetObject")

    monkeypatch.setattr(handler.s3_service, "download", boom)

    with pytest.raises(ClientError):
        handler.get_ocr_data("k")


# --- load_or_init_conversation ---
def test_load_or_init_conversation_existing(monkeypatch):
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

    monkeypatch.setattr(
        handler.s3_service,
        "download",
        lambda bucket, key: conv.model_dump_json(),
    )

    out = handler.load_or_init_conversation("job-1")
    assert out.job_id == "job-1"
    assert len(out.messages) == 1


def test_load_or_init_conversation_no_such_key(monkeypatch):
    def no_such(bucket, key):
        raise ClientError({"Error": {"Code": "NoSuchKey"}}, "GetObject")

    monkeypatch.setattr(handler.s3_service, "download", no_such)
    out = handler.load_or_init_conversation("job-x")
    assert out.job_id == "job-x"
    assert out.messages == []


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
    contents = handler.build_contents(conv, "u2")
    assert [c.get("role") for c in contents] == ["user", "model", "user"]
    assert contents[-1]["parts"][0]["text"] == "u2"


# --- build_payload ---
def test_build_payload_shape():
    payload = handler.build_payload("sys", [{"role": "user", "parts": [{"text": "hi"}]}])
    assert "system_instruction" in payload
    assert "contents" in payload and len(payload["contents"]) == 1
    assert payload["generationConfig"]["responseMimeType"] == "application/json"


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

    monkeypatch.setattr(handler.requests, "post", fake_post)
    out = handler.call_gemini({})
    assert out == {"ok": True}


def test_call_gemini_error(monkeypatch):
    def fake_post(*args, **kwargs):
        return _Resp(500, {"err": True})

    monkeypatch.setattr(handler.requests, "post", fake_post)
    with pytest.raises(Exception):
        handler.call_gemini({})


# --- get_llm_response_text ---
def test_get_llm_response_text_ok():
    resp = {"candidates": [{"content": {"parts": [{"text": "{}"}]}}]}
    txt = handler.get_llm_response_text(resp)
    assert txt == "{}"


def test_get_llm_response_text_bad_shape():
    with pytest.raises(Exception):
        handler.get_llm_response_text({})


# --- _clean_markdown_json + validate_json ---
def test_validate_json_after_clean_ok():
    raw = """```json\n{"a":1}\n```"""
    cleaned = handler._clean_markdown_json(raw)
    handler.validate_json(cleaned)  # should not raise


def test_validate_json_raises_on_invalid():
    with pytest.raises(Exception):
        handler.validate_json("not-json")


# --- parse_usage ---
def test_parse_usage_full():
    usage = handler.parse_usage({"usageMetadata": {"promptTokenCount": 3, "candidatesTokenCount": 7}})
    assert usage.prompt_tokens == 3 and usage.completion_tokens == 7


def test_parse_usage_missing():
    usage = handler.parse_usage({})
    assert usage.prompt_tokens == 0 and usage.completion_tokens == 0


# --- make_conversation_message / make_updated_conversation ---
def test_make_conversation_message_and_update_conversation():
    msg = handler.make_conversation_message(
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

    conv1 = handler.make_updated_conversation(conv0, msg)
    assert conv1 is not conv0
    assert len(conv1.messages) == 1
    assert conv1.total_processing_time_seconds == 1.2
    assert conv1.total_token_usage["prompt_tokens"] == 2
    assert conv1.total_token_usage["completion_tokens"] == 5


