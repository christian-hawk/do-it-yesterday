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
    """Test LLMResult contract validation."""
    from src.shared.models.validation_result import ValidationResult

    llm_result = LLMResult(
        job_id="test123",
        s3_result_key="results/test123/extracted-data.json",
        s3_session_key="sessions/test123/conversation.json",
        llm_processing_time_seconds=5.8,
        token_usage=LLMTokenUsage(prompt_tokens=1200, completion_tokens=350),
        validation_result=ValidationResult(
            validation_status="VALID",
            validation_error=None
        )
    )
    assert llm_result.job_id == "test123"
    assert llm_result.token_usage.prompt_tokens == 1200


def test_llm_result_no_extracted_data():
    """Ensure LLMResult does NOT contain extracted_data field."""
    from src.shared.models.validation_result import ValidationResult

    llm_result = LLMResult(
        job_id="test123",
        s3_result_key="key",
        s3_session_key="sessions/test123/conversation.json",
        llm_processing_time_seconds=5.8,
        token_usage=LLMTokenUsage(prompt_tokens=100, completion_tokens=50),
        validation_result=ValidationResult(
            validation_status="VALID",
            validation_error=None
        )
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
        validationResult={
            "validation_status": "VALID",
            "validation_error": None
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


def test_llm_result_includes_validation_result():
    """Test LLMResult with validation_result and s3_session_key fields."""
    from src.shared.models.validation_result import ValidationResult

    # Create ValidationResult
    validation_result = ValidationResult(
        validation_status="VALID",
        validation_error=None
    )

    # Create LLMResult with new fields
    llm_result = LLMResult(
        job_id="test123",
        s3_result_key="results/test123/data.json",
        s3_session_key="sessions/test123/conversation.json",
        llm_processing_time_seconds=5.2,
        token_usage=LLMTokenUsage(prompt_tokens=100, completion_tokens=50),
        validation_result=validation_result
    )

    assert llm_result.validation_result.validation_status == "VALID"
    assert llm_result.s3_session_key == "sessions/test123/conversation.json"

    # Test with LOW_CONFIDENCE
    validation_low_conf = ValidationResult(
        validation_status="LOW_CONFIDENCE",
        validation_error="Schema validation failed"
    )

    llm_result_low = LLMResult(
        job_id="test456",
        s3_result_key="results/test456/data.json",
        s3_session_key="sessions/test456/conversation.json",
        llm_processing_time_seconds=12.5,
        token_usage=LLMTokenUsage(prompt_tokens=200, completion_tokens=100),
        validation_result=validation_low_conf
    )

    assert llm_result_low.validation_result.validation_status == "LOW_CONFIDENCE"
    assert llm_result_low.validation_result.validation_error == "Schema validation failed"


def test_job_record_requires_validation_result():
    """Test JobRecord with REQUIRED validation_result field."""
    from pydantic import ValidationError as PydanticValidationError

    # Should work with validation_result
    job = JobRecord(
        jobId="test123",
        status="COMPLETED",
        fileUrl="s3://bucket/doc.pdf",
        callbackUrl="https://api.example.com/webhook",
        schemaChecksum="sha256:abc123",
        createdAt="2025-09-30T10:00:00Z",
        updatedAt="2025-09-30T10:05:00Z",
        validationResult={
            "validation_status": "VALID",
            "validation_error": None
        }
    )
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
        validationResult={
            "validation_status": "LOW_CONFIDENCE",
            "validation_error": "Missing required field: client_name"
        }
    )
    assert job_low.validation_result["validation_status"] == "LOW_CONFIDENCE"
    assert job_low.validation_result["validation_error"] == "Missing required field: client_name"

    # Should fail without validation_result
    with pytest.raises(PydanticValidationError) as exc_info:
        JobRecord(
            jobId="test789",
            status="COMPLETED",
            fileUrl="s3://bucket/doc.pdf",
            callbackUrl="https://api.example.com/webhook",
            schemaChecksum="sha256:abc123",
            createdAt="2025-09-30T10:00:00Z",
            updatedAt="2025-09-30T10:05:00Z"
        )

    # Verify error message mentions validationResult (the alias)
    assert "validationresult" in str(exc_info.value).lower()
