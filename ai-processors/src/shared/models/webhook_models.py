"""Webhook payload models for job completion notifications."""

from typing import Any, Dict, Literal, Optional
from pydantic import BaseModel, Field


class WebhookSuccessPayload(BaseModel):
    """Webhook payload sent when job completes successfully.

    Sent to the callbackUrl when job status reaches COMPLETED.
    All fields are required as per OpenAPI contract.
    """

    job_id: str = Field(..., alias="jobId", description="Unique job identifier")
    status: Literal["COMPLETED"] = Field(..., description="Job status (always COMPLETED)")
    timestamp: str = Field(
        ...,
        description="ISO 8601 timestamp when webhook was sent"
    )
    confidence: float = Field(
        ...,
        ge=0.0,
        le=100.0,
        description="OCR confidence score (0-100%)"
    )
    result_url: str = Field(
        ...,
        alias="resultUrl",
        description="S3 URL of extracted JSON data"
    )
    ocr_processing_time_seconds: Optional[float] = Field(
        None,
        alias="ocrProcessingTimeSeconds",
        description="OCR processing duration in seconds"
    )
    llm_processing_time_seconds: float = Field(
        ...,
        alias="llmProcessingTimeSeconds",
        description="LLM processing duration in seconds"
    )
    llm_token_usage: Dict[str, Any] = Field(
        ...,
        alias="llmTokenUsage",
        description="LLM token consumption metrics: {prompt_tokens: int, completion_tokens: int}"
    )

    doc_type_validation: Optional[Dict[str, Any]] = Field(
        None,
        alias="docTypeValidation",
        description="Document type validation result: {valid: bool, title_found: bool, reason: str|None, page_text_preview: str|None}",
    )
    validation_result: Dict[str, Any] = Field(
        ...,
        alias="validationResult",
        description="JSON Schema validation result: {validation_status: 'VALID'|'LOW_CONFIDENCE', validation_error: str|None}"
    )

    class Config:
        populate_by_name = True
        json_schema_extra = {
            "example": {
                "jobId": "abc123def456",
                "status": "COMPLETED",
                "timestamp": "2025-10-03T14:30:00Z",
                "confidence": 98.97,
                "resultUrl": "s3://bucket/results/abc123def456/extracted-data.json",
                "ocrProcessingTimeSeconds": 92.5,
                "llmProcessingTimeSeconds": 221.4,
                "llmTokenUsage": {
                    "prompt_tokens": 38967,
                    "completion_tokens": 22827
                },
                "docTypeValidation": {
                    "valid": True,
                    "title_found": True,
                    "reason": None,
                    "page_text_preview": "Invoice #12345..."
                },
                "validationResult": {
                    "validation_status": "VALID",
                    "validation_error": None
                }
            }
        }


class WebhookFailurePayload(BaseModel):
    """Webhook payload sent when job fails.

    Sent to the callbackUrl when job status reaches FAILED.
    Contains job ID, status, timestamp, and error message.
    """

    job_id: str = Field(..., alias="jobId", description="Unique job identifier")
    status: Literal["FAILED"] = Field(..., description="Job status (always FAILED)")
    timestamp: str = Field(
        ...,
        description="ISO 8601 timestamp when webhook was sent"
    )
    error_message: str = Field(
        ...,
        alias="errorMessage",
        description="Error description explaining why the job failed"
    )

    class Config:
        populate_by_name = True
        json_schema_extra = {
            "example": {
                "jobId": "abc123def456",
                "status": "FAILED",
                "timestamp": "2025-10-03T14:25:00Z",
                "errorMessage": "Textract analysis failed: Invalid document format"
            }
        }
