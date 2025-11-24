"""Unit tests for webhook payload models."""

import pytest
from pydantic import ValidationError
from src.shared.models import WebhookSuccessPayload, WebhookFailurePayload


def test_webhook_success_payload_with_all_required_fields():
    payload = WebhookSuccessPayload(
        jobId="abc123",
        status="COMPLETED",
        timestamp="2025-10-03T14:30:00Z",
        confidence=98.5,
        resultUrl="s3://bucket/results/abc123.json",
        ocrProcessingTimeSeconds=92.5,
        llmProcessingTimeSeconds=221.4,
        llmTokenUsage={"prompt_tokens": 1000, "completion_tokens": 500},
        docTypeValidation={"valid": True, "title_found": True},
        validationResult={"validation_status": "VALID", "validation_error": None}
    )

    assert payload.job_id == "abc123"
    assert payload.status == "COMPLETED"
    assert payload.confidence == 98.5
    assert payload.llm_token_usage["prompt_tokens"] == 1000


def test_webhook_success_payload_serializes_with_camel_case_aliases():
    payload = WebhookSuccessPayload(
        jobId="abc123",
        status="COMPLETED",
        timestamp="2025-10-03T14:30:00Z",
        confidence=98.5,
        resultUrl="s3://bucket/results/abc123.json",
        ocrProcessingTimeSeconds=92.5,
        llmProcessingTimeSeconds=221.4,
        llmTokenUsage={"prompt_tokens": 1000, "completion_tokens": 500},
        docTypeValidation={"valid": True, "title_found": True},
        validationResult={"validation_status": "VALID", "validation_error": None}
    )

    dumped = payload.model_dump(by_alias=True)
    assert "jobId" in dumped
    assert "resultUrl" in dumped
    assert "ocrProcessingTimeSeconds" in dumped
    assert "llmProcessingTimeSeconds" in dumped
    assert "llmTokenUsage" in dumped
    assert "docTypeValidation" in dumped
    assert "validationResult" in dumped


def test_webhook_success_payload_accepts_confidence_zero():
    payload = WebhookSuccessPayload(
        jobId="abc123",
        status="COMPLETED",
        timestamp="2025-10-03T14:30:00Z",
        confidence=0.0,
        resultUrl="s3://bucket/results/abc123.json",
        ocrProcessingTimeSeconds=92.5,
        llmProcessingTimeSeconds=221.4,
        llmTokenUsage={"prompt_tokens": 1000, "completion_tokens": 500},
        docTypeValidation={"valid": True, "title_found": True},
        validationResult={"validation_status": "VALID", "validation_error": None}
    )
    assert payload.confidence == 0.0


def test_webhook_success_payload_rejects_confidence_above_100():
    with pytest.raises(ValidationError) as exc_info:
        WebhookSuccessPayload(
            jobId="abc123",
            status="COMPLETED",
            timestamp="2025-10-03T14:30:00Z",
            confidence=101.0,
            resultUrl="s3://bucket/results/abc123.json",
            ocrProcessingTimeSeconds=92.5,
            llmProcessingTimeSeconds=221.4,
            llmTokenUsage={"prompt_tokens": 1000, "completion_tokens": 500},
            docTypeValidation={"valid": True, "title_found": True},
            validationResult={"validation_status": "VALID", "validation_error": None}
        )
    assert "confidence" in str(exc_info.value)


def test_webhook_success_payload_requires_llm_token_usage():
    with pytest.raises(ValidationError):
        WebhookSuccessPayload(
            jobId="abc123",
            status="COMPLETED",
            timestamp="2025-10-03T14:30:00Z",
            confidence=98.5,
            resultUrl="s3://bucket/results/abc123.json",
            ocrProcessingTimeSeconds=92.5,
            llmProcessingTimeSeconds=221.4,
            docTypeValidation={"valid": True, "title_found": True},
            validationResult={"validation_status": "VALID", "validation_error": None}
        )


def test_webhook_success_payload_allows_missing_doc_type_validation():
    """Test that docTypeValidation is optional (XLS files don't have it)."""
    payload = WebhookSuccessPayload(
        jobId="abc123",
        status="COMPLETED",
        timestamp="2025-10-03T14:30:00Z",
        confidence=98.5,
        resultUrl="s3://bucket/results/abc123.json",
        ocrProcessingTimeSeconds=92.5,
        llmProcessingTimeSeconds=221.4,
        llmTokenUsage={"prompt_tokens": 1000, "completion_tokens": 500},
        validationResult={"validation_status": "VALID", "validation_error": None}
    )
    assert payload.doc_type_validation is None


def test_webhook_success_payload_requires_validation_result():
    with pytest.raises(ValidationError):
        WebhookSuccessPayload(
            jobId="abc123",
            status="COMPLETED",
            timestamp="2025-10-03T14:30:00Z",
            confidence=98.5,
            resultUrl="s3://bucket/results/abc123.json",
            ocrProcessingTimeSeconds=92.5,
            llmProcessingTimeSeconds=221.4,
            llmTokenUsage={"prompt_tokens": 1000, "completion_tokens": 500},
            docTypeValidation={"valid": True, "title_found": True}
        )


def test_webhook_success_payload_allows_missing_ocr_processing_time():
    """Test that ocrProcessingTimeSeconds is optional (XLS files don't have OCR)."""
    payload = WebhookSuccessPayload(
        jobId="abc123",
        status="COMPLETED",
        timestamp="2025-10-03T14:30:00Z",
        confidence=98.5,
        resultUrl="s3://bucket/results/abc123.json",
        llmProcessingTimeSeconds=221.4,
        llmTokenUsage={"prompt_tokens": 1000, "completion_tokens": 500},
        docTypeValidation={"valid": True, "title_found": True},
        validationResult={"validation_status": "VALID", "validation_error": None}
    )
    assert payload.ocr_processing_time_seconds is None


def test_webhook_success_payload_requires_llm_processing_time():
    with pytest.raises(ValidationError):
        WebhookSuccessPayload(
            jobId="abc123",
            status="COMPLETED",
            timestamp="2025-10-03T14:30:00Z",
            confidence=98.5,
            resultUrl="s3://bucket/results/abc123.json",
            ocrProcessingTimeSeconds=92.5,
            llmTokenUsage={"prompt_tokens": 1000, "completion_tokens": 500},
            docTypeValidation={"valid": True, "title_found": True},
            validationResult={"validation_status": "VALID", "validation_error": None}
        )


def test_webhook_success_payload_only_accepts_completed_status():
    with pytest.raises(ValidationError) as exc_info:
        WebhookSuccessPayload(
            jobId="abc123",
            status="FAILED",
            timestamp="2025-10-03T14:30:00Z",
            confidence=98.5,
            resultUrl="s3://bucket/results/abc123.json",
            ocrProcessingTimeSeconds=92.5,
            llmProcessingTimeSeconds=221.4,
            llmTokenUsage={"prompt_tokens": 1000, "completion_tokens": 500},
            docTypeValidation={"valid": True, "title_found": True},
            validationResult={"validation_status": "VALID", "validation_error": None}
        )
    assert "status" in str(exc_info.value).lower()


def test_webhook_failure_payload_with_all_required_fields():
    payload = WebhookFailurePayload(
        jobId="abc123",
        status="FAILED",
        timestamp="2025-10-03T14:25:00Z",
        errorMessage="OCR failed: Invalid document format"
    )

    assert payload.job_id == "abc123"
    assert payload.status == "FAILED"
    assert payload.error_message == "OCR failed: Invalid document format"


def test_webhook_failure_payload_serializes_with_camel_case_aliases():
    payload = WebhookFailurePayload(
        jobId="abc123",
        status="FAILED",
        timestamp="2025-10-03T14:25:00Z",
        errorMessage="OCR failed: Invalid document format"
    )

    dumped = payload.model_dump(by_alias=True)
    assert "jobId" in dumped
    assert "errorMessage" in dumped
    assert "job_id" not in dumped
    assert "error_message" not in dumped


def test_webhook_failure_payload_requires_error_message():
    with pytest.raises(ValidationError):
        WebhookFailurePayload(
            jobId="abc123",
            status="FAILED",
            timestamp="2025-10-03T14:25:00Z"
        )


def test_webhook_failure_payload_only_accepts_failed_status():
    with pytest.raises(ValidationError) as exc_info:
        WebhookFailurePayload(
            jobId="abc123",
            status="COMPLETED",
            timestamp="2025-10-03T14:25:00Z",
            errorMessage="OCR failed"
        )
    assert "status" in str(exc_info.value).lower()


def test_webhook_success_payload_serializes_to_json():
    payload = WebhookSuccessPayload(
        jobId="abc123",
        status="COMPLETED",
        timestamp="2025-10-03T14:30:00Z",
        confidence=98.5,
        resultUrl="s3://bucket/results/abc123.json",
        ocrProcessingTimeSeconds=92.5,
        llmProcessingTimeSeconds=221.4,
        llmTokenUsage={"prompt_tokens": 1000, "completion_tokens": 500},
        docTypeValidation={"valid": True, "title_found": True},
        validationResult={"validation_status": "VALID", "validation_error": None}
    )

    json_str = payload.model_dump_json(by_alias=True)
    assert '"jobId":"abc123"' in json_str or '"jobId": "abc123"' in json_str
    assert '"status":"COMPLETED"' in json_str or '"status": "COMPLETED"' in json_str
    assert '"llmTokenUsage"' in json_str
    assert '"docTypeValidation"' in json_str
    assert '"validationResult"' in json_str


def test_webhook_failure_payload_serializes_to_json():
    payload = WebhookFailurePayload(
        jobId="abc123",
        status="FAILED",
        timestamp="2025-10-03T14:25:00Z",
        errorMessage="OCR failed: Invalid document format"
    )

    json_str = payload.model_dump_json(by_alias=True)
    assert '"jobId":"abc123"' in json_str or '"jobId": "abc123"' in json_str
    assert '"status":"FAILED"' in json_str or '"status": "FAILED"' in json_str
    assert '"errorMessage"' in json_str
