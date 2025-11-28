"""Unit tests for shared models and contracts."""

import pytest

from src.shared.models import (
    JobStatus,
    OCRResult,
    LLMResult,
    LLMTokenUsage,
    JobRecord,
    CreateJobRequest,
    CreateJobResponse,
    GetJobResponse,
    ErrorResponse,
    WorkflowError,
)
from src.shared.models.api_models import GetJobResponseFinished
from src.shared.models.enums import DocumentInputType

from pydantic import ValidationError

def test_job_status_enum():
    """Test JobStatus enumeration values."""
    assert JobStatus.PENDING == "PENDING"
    assert JobStatus.RUNNING == "RUNNING"
    assert JobStatus.COMPLETED == "COMPLETED"
    assert JobStatus.FAILED == "FAILED"


def test_ocr_result_validation():
    """Test OCRResult contract validation."""
    # Valid OCRResult
    ocr_result = OCRResult(
        job_id="test123",
        confidence=95.5,
        s3_raw_result_key="ocr-results/test123/textract-raw.json",
        ocr_processing_time_seconds=2.5,
        page_count=3
    )
    assert ocr_result.job_id == "test123"
    assert ocr_result.confidence == 95.5

    # Test confidence validation (must be 0-100)
    with pytest.raises(ValueError):
        OCRResult(
            job_id="test123",
            confidence=101.0,  # Invalid: > 100
            s3_raw_result_key="key",
            ocr_processing_time_seconds=1.0
        )


def test_ocr_result_no_raw_text():
    """Ensure OCRResult does NOT contain raw_text field."""
    ocr_result = OCRResult(
        job_id="test123",
        confidence=95.5,
        s3_raw_result_key="key",
        ocr_processing_time_seconds=2.5
    )
    # Verify raw_text is not in the model
    assert not hasattr(ocr_result, 'raw_text')


def test_llm_token_usage():
    """Test LLMTokenUsage model."""
    token_usage = LLMTokenUsage(
        prompt_tokens=1200,
        completion_tokens=350
    )
    assert token_usage.prompt_tokens == 1200
    assert token_usage.completion_tokens == 350


def test_llm_result_validation():
    """Test LLMResult contract validation.

    Note: validation_result is NOT part of LLMResult.
    It is added to Step Functions state by the ValidationTask.
    """
    llm_result = LLMResult(
        job_id="test123",
        s3_result_key="results/test123/extracted-data.json",
        s3_conversation_key="conversations/test123/conversation.json",
        llm_processing_time_seconds=5.8,
        token_usage=LLMTokenUsage(prompt_tokens=1200, completion_tokens=350),
        retry_count=0
    )
    assert llm_result.job_id == "test123"
    assert llm_result.token_usage.prompt_tokens == 1200
    assert llm_result.s3_conversation_key == "conversations/test123/conversation.json"
    assert llm_result.retry_count == 0

    # Verify extra fields are not in the model
    assert not hasattr(llm_result, 'validation_result')


def test_llm_result_no_extracted_data():
    """Ensure LLMResult does NOT contain extracted_data field."""
    llm_result = LLMResult(
        job_id="test123",
        s3_result_key="key",
        s3_conversation_key="conversations/test123/conversation.json",
        llm_processing_time_seconds=5.8,
        token_usage=LLMTokenUsage(prompt_tokens=100, completion_tokens=50),
        retry_count=0
    )
    # Verify extracted_data is not in the model
    assert not hasattr(llm_result, 'extracted_data')


def test_job_record_with_aliases():
    """Test JobRecord DynamoDB schema with camelCase aliases."""
    job_record = JobRecord(
        jobId="test123",
        status=JobStatus.COMPLETED,
        fileUrl="s3://bucket/doc.pdf",
        callbackUrl="https://api.example.com/webhook",
        schemaChecksum="sha256:abc123",
        inputType=DocumentInputType.PDF,
        validationResult={
            "validation_status": "VALID",
            "validation_error": None
        },
        docTypeValidation={
            "valid": True,
            "title_found": True
        },
        confidence=92.5,
        resultUrl="s3://bucket/results/test123.json",
        createdAt="2025-09-30T10:00:00Z",
        updatedAt="2025-09-30T10:05:00Z",
        llmProcessingTimeSeconds=25.8,
        ocrProcessingTimeSeconds=9.4,
        llmTokenUsage=LLMTokenUsage(prompt_tokens=1200, completion_tokens=350)
    )

    # Test alias access
    data = job_record.model_dump(by_alias=True)
    assert data["jobId"] == "test123"
    assert data["fileUrl"] == "s3://bucket/doc.pdf"
    assert data["callbackUrl"] == "https://api.example.com/webhook"
    assert data["resultUrl"] == "s3://bucket/results/test123.json"
    assert data["validationResult"]["validation_status"] == "VALID"
    assert data["docTypeValidation"]["valid"] is True


def test_job_record_without_optional_fields():
    """Test JobRecord can be created without validation_result and doc_type_validation."""
    job_record = JobRecord(
        jobId="test123",
        status=JobStatus.PENDING,
        fileUrl="s3://bucket/doc.pdf",
        callbackUrl="https://api.example.com/webhook",
        schemaChecksum="sha256:abc123",
        createdAt="2025-09-30T10:00:00Z",
        updatedAt="2025-09-30T10:00:00Z",
        inputType=DocumentInputType.PDF,
    )

    assert job_record.validation_result is None
    assert job_record.doc_type_validation is None


def test_create_job_request_validation():
    """Test CreateJobRequest validates schema as dict."""
    # Valid request
    request = CreateJobRequest(
        fileUrl="s3://bucket/doc.pdf",
        callbackUrl="https://api.example.com/webhook",
        schema={"type": "object", "properties": {"name": {"type": "string"}}}
    )
    assert request.file_url == "s3://bucket/doc.pdf"
    assert str(request.callback_url) == "https://api.example.com/webhook"

    # Empty schema should fail
    with pytest.raises(ValueError, match="Schema cannot be empty"):
        CreateJobRequest(
            fileUrl="s3://bucket/doc.pdf",
            callbackUrl="https://api.example.com/webhook",
            schema={}
        )


def test_create_job_response():
    """Test CreateJobResponse model."""
    response = CreateJobResponse(jobId="test123", status="PENDING")
    data = response.model_dump(by_alias=True)
    assert data["jobId"] == "test123"
    assert data["status"] == "PENDING"


def test_get_job_response_optional_fields():
    """Test GetJobResponse with optional fields."""
    # Completed job
    response = GetJobResponse(
        jobId="test123",
        status="COMPLETED",
        callbackUrl="https://api.example.com/webhook",
        confidence=95.0,
        resultUrl="s3://bucket/results/test123.json"
    )
    assert response.confidence == 95.0
    assert str(response.callback_url) == "https://api.example.com/webhook"

    # Failed job
    response_failed = GetJobResponse(
        jobId="test456",
        status="FAILED",
        callbackUrl="https://api.example.com/webhook",
        errorMessage="OCR processing failed"
    )
    assert response_failed.error_message == "OCR processing failed"
    assert response_failed.confidence is None


def test_error_response():
    """Test ErrorResponse standardized format."""
    error = ErrorResponse(errorCode="INVALID_REQUEST", message="Missing fileUrl")
    data = error.model_dump(by_alias=True)
    assert data["errorCode"] == "INVALID_REQUEST"
    assert data["message"] == "Missing fileUrl"


def test_workflow_error():
    """Test WorkflowError for Step Functions error handling."""
    error = WorkflowError(
        error_type="States.TaskFailed",
        cause="Lambda timeout",
        failed_task="LLM"
    )
    assert error.error_type == "States.TaskFailed"
    assert error.failed_task == "LLM"


def test_llm_result_does_not_include_validation_result():
    """Test LLMResult does NOT include validation_result field.

    validation_result is added to the Step Functions STATE by ValidationTask,
    not returned by LLMResult. LLMResult only contains the LLM task output.
    """
    # Create LLMResult without validation_result
    llm_result = LLMResult(
        job_id="test123",
        s3_result_key="results/test123/data.json",
        s3_conversation_key="conversations/test123/conversation.json",
        llm_processing_time_seconds=5.2,
        token_usage=LLMTokenUsage(prompt_tokens=100, completion_tokens=50),
        retry_count=1
    )

    # Verify LLMResult has correct fields
    assert llm_result.job_id == "test123"
    assert llm_result.s3_result_key == "results/test123/data.json"
    assert llm_result.s3_conversation_key == "conversations/test123/conversation.json"
    assert llm_result.llm_processing_time_seconds == 5.2
    assert llm_result.token_usage.prompt_tokens == 100
    assert llm_result.token_usage.completion_tokens == 50
    assert llm_result.retry_count == 1

    # Verify validation_result is NOT in LLMResult
    assert not hasattr(llm_result, 'validation_result')


def test_job_record_with_validation_result():
    """Test JobRecord with optional validation_result field."""
    # Should work with validation_result
    job = JobRecord(
        jobId="test123",
        status="COMPLETED",
        fileUrl="s3://bucket/doc.pdf",
        callbackUrl="https://api.example.com/webhook",
        schemaChecksum="sha256:abc123",
        createdAt="2025-09-30T10:00:00Z",
        updatedAt="2025-09-30T10:05:00Z",
        inputType=DocumentInputType.PDF,
        validationResult={
            "validation_status": "VALID",
            "validation_error": None
        }
    )
    assert job.validation_result is not None
    assert job.validation_result["validation_status"] == "VALID"

    # Test with LOW_CONFIDENCE
    job_low = JobRecord(
        jobId="test456",
        status="COMPLETED",
        fileUrl="s3://bucket/doc.pdf",
        callbackUrl="https://api.example.com/webhook",
        schemaChecksum="sha256:abc123",
        createdAt="2025-09-30T10:00:00Z",
        updatedAt="2025-09-30T10:05:00Z",
        inputType=DocumentInputType.PDF,
        validationResult={
            "validation_status": "LOW_CONFIDENCE",
            "validation_error": "Missing required field: client_name"
        }
    )
    assert job_low.validation_result["validation_status"] == "LOW_CONFIDENCE"
    assert job_low.validation_result["validation_error"] == "Missing required field: client_name"

    # Should work without validation_result (optional field)
    job_no_validation = JobRecord(
        jobId="test789",
        status="PENDING",
        fileUrl="s3://bucket/doc.pdf",
        callbackUrl="https://api.example.com/webhook",
        schemaChecksum="sha256:abc123",
        createdAt="2025-09-30T10:00:00Z",
        updatedAt="2025-09-30T10:00:00Z",
        inputType=DocumentInputType.PDF,
    )
    assert job_no_validation.validation_result is None


def test_get_job_response_finished():
    """Test GetJobResponseFinished model with all required fields."""
    response = GetJobResponseFinished(
        jobId="test123",
        status="COMPLETED",
        callbackUrl="https://api.example.com/webhook",
        confidence=95.0,
        resultUrl="s3://bucket/results/test123.json",
        ocrProcessingTimeSeconds=2.5,
        llmProcessingTimeSeconds=5.3,
        llmTokenUsage={
            "prompt_tokens": 150,
            "completion_tokens": 20
        },
        webhookDelivered=True,
        validationResult={
            "validation_status": "VALID",
            "validation_error": None
        },
        docTypeValidation={
            "valid": True,
            "title_found": True
        },
        inputType="PDF"
    )

    assert response.confidence == 95.0
    assert response.result_url == "s3://bucket/results/test123.json"
    assert response.ocr_processing_time_seconds == 2.5
    assert response.llm_processing_time_seconds == 5.3
    assert response.webhook_delivered is True
    assert response.validation_result["validation_status"] == "VALID"
    assert response.doc_type_validation["valid"] is True

    # Test error_message is optional
    response_failed = GetJobResponseFinished(
        jobId="test456",
        status="FAILED",
        callbackUrl="https://api.example.com/webhook",
        confidence=0.0,
        resultUrl="s3://bucket/results/test456.json",
        ocrProcessingTimeSeconds=1.0,
        llmProcessingTimeSeconds=0.0,
        llmTokenUsage={"prompt_tokens": 0, "completion_tokens": 0},
        webhookDelivered=False,
        validationResult={"validation_status": "VALID"},
        docTypeValidation={"valid": False, "title_found": False},
        inputType="PDF",
        errorMessage="Processing failed"
    )
    assert response_failed.error_message == "Processing failed"


def test_get_job_response_finished_missing_required_fields():
    """Test GetJobResponseFinished fails when required fields are missing."""
    
    # Missing confidence
    with pytest.raises(ValidationError):
        GetJobResponseFinished(
            jobId="test123",
            callbackUrl="https://api.example.com/webhook",
            resultUrl="s3://bucket/results/test123.json",
            ocrProcessingTimeSeconds=2.5,
            llmProcessingTimeSeconds=5.3,
            llmTokenUsage={"prompt_tokens": 150, "completion_tokens": 20},
            webhookDelivered=True,
            validationResult={"validation_status": "VALID"},
            docTypeValidation={"valid": True, "title_found": True}
        )
