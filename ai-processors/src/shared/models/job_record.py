"""JobRecord model for DynamoDB schema."""

from typing import Any, Optional

from pydantic import BaseModel, Field

from .enums import DocumentInputType, JobStatus
from .llm_result import LLMTokenUsage


class JobRecord(BaseModel):
    """DynamoDB JobsTable record schema.

    Represents the complete job state stored in DynamoDB.
    Matches the schema defined in PRD section 5.

    Note: validation_result and doc_type_validation are optional as they are
    added incrementally during the workflow. DynamoDB is schemaless, so these
    fields may not exist in early stages.
    """

    job_id: str = Field(..., alias="jobId", description="Primary key - unique job identifier")
    status: JobStatus = Field(..., description="Job status (PENDING, RUNNING, COMPLETED, FAILED)")
    file_url: str = Field(..., alias="fileUrl", description="S3 URL of the input document")
    callback_url: str = Field(
        ...,
        alias="callbackUrl",
        description="Webhook URL for job completion/failure notifications",
    )
    schema_checksum: str = Field(..., alias="schemaChecksum", description="SHA-256 checksum of the schema")
    input_type: DocumentInputType = Field(
        ...,
        alias="inputType",
        description="Original input type (e.g., PDF, SPREADSHEET).",
    )
    rejection_reason: Optional[str] = Field(None, alias="rejectionReason", description="Reason for rejection")
    validation_result: Optional[dict[str, Any]] = Field(
        None,
        alias="validationResult",
        description="Validation outcome: {validation_status: 'VALID'|'LOW_CONFIDENCE', validation_error: str|None}",
    )
    doc_type_validation: Optional[dict[str, Any]] = Field(
        None,
        alias="docTypeValidation",
        description="Document type validation result: {valid: bool, reason: str, title_found: bool, page_text_preview: str}",
    )
    confidence: Optional[float] = Field(None, ge=0.0, le=100.0, description="OCR confidence score (0-100)")
    result_url: Optional[str] = Field(None, alias="resultUrl", description="S3 URL of the extracted JSON result")
    created_at: str = Field(..., alias="createdAt", description="ISO 8601 timestamp when job was created")
    updated_at: str = Field(..., alias="updatedAt", description="ISO 8601 timestamp when job was last updated")
    llm_processing_time_seconds: Optional[float] = Field(
        None,
        alias="llmProcessingTimeSeconds",
        description="Time taken for LLM processing",
    )
    ocr_processing_time_seconds: Optional[float] = Field(
        None,
        alias="ocrProcessingTimeSeconds",
        description="Time taken for OCR processing",
    )
    llm_token_usage: Optional[LLMTokenUsage] = Field(
        None,
        alias="llmTokenUsage",
        description="Token usage from LLM API",
    )
    error_message: Optional[str] = Field(
        None,
        alias="errorMessage",
        description="Error message if job failed",
    )
    webhook_delivered: Optional[bool] = Field(
        None,
        alias="webhookDelivered",
        description="Whether webhook was successfully delivered",
    )
    webhook_delivered_at: Optional[str] = Field(
        None,
        alias="webhookDeliveredAt",
        description="ISO 8601 timestamp of webhook delivery",
    )

    class Config:
        populate_by_name = True
        json_schema_extra = {
            "example": {
                "jobId": "abc123",
                "status": "COMPLETED",
                "fileUrl": "s3://bucket/document.pdf",
                "callbackUrl": "https://api.example.com/webhook/job-complete",
                "schemaChecksum": "sha256:abcd123...",
                "inputType": "PDF",
                "validationResult": {
                    "validation_status": "VALID",
                    "validation_error": None,
                },
                "docTypeValidation": {
                    "valid": False,
                    "reason": "Document type: Expected title 'Invoice' not found in document",
                    "title_found": False,
                    "page_text_preview": "QUALITY RECORD...",
                },
                "confidence": 92.5,
                "resultUrl": "s3://bucket/results/abc123.json",
                "createdAt": "2025-09-30T10:00:00Z",
                "updatedAt": "2025-09-30T10:05:00Z",
                "llmProcessingTimeSeconds": 25.8,
                "ocrProcessingTimeSeconds": 9.4,
                "llmTokenUsage": {
                    "promptTokens": 1200,
                    "completionTokens": 350,
                },
                "webhookDelivered": True,
                "webhookDeliveredAt": "2025-09-30T10:05:15Z",
            }
        }
