"""API request and response models."""

from typing import Dict, Any, Optional
from pydantic import BaseModel, Field, HttpUrl, field_validator


class CreateJobRequest(BaseModel):
    """POST /jobs request body."""
    file_url: str = Field(..., alias="fileUrl", description="S3 URL of the document to process")
    extraction_schema: Dict[str, Any] = Field(..., alias="schema", description="JSON Schema for extraction")
    callback_url: HttpUrl = Field(..., alias="callbackUrl", description="HTTPS webhook URL for job completion/failure notifications")

    @field_validator('extraction_schema')
    @classmethod
    def validate_schema(cls, v: Dict[str, Any]) -> Dict[str, Any]:
        """Ensure schema is a well-formed JSON Schema Draft 7."""
        if not isinstance(v, dict):
            raise ValueError("Schema must be a JSON object (dictionary)")
        if not v:
            raise ValueError("Schema cannot be empty")

        # Validate it's a valid JSON Schema Draft 7
        from jsonschema import Draft7Validator
        from jsonschema.exceptions import SchemaError

        try:
            Draft7Validator.check_schema(v)
        except SchemaError as e:
            raise ValueError(f"Invalid JSON Schema: {e.message}")

        return v

    class Config:
        populate_by_name = True
        json_schema_extra = {
            "example": {
                "fileUrl": "s3://bucket/document.pdf",
                "callbackUrl": "https://api.example.com/webhook/job-complete",
                "schema": {
                    "type": "object",
                    "properties": {
                        "invoice_number": {"type": "string"},
                        "date": {"type": "string"},
                        "total": {"type": "number"}
                    }
                }
            }
        }


class CreateJobResponse(BaseModel):
    """POST /jobs response body."""
    job_id: str = Field(..., alias="jobId", description="Unique job identifier")
    status: str = Field(..., description="Initial job status (PENDING)")

    class Config:
        populate_by_name = True
        json_schema_extra = {
            "example": {
                "jobId": "abc123",
                "status": "PENDING"
            }
        }


class GetJobResponse(BaseModel):
    """GET /jobs/{jobId} response body."""
    job_id: str = Field(..., alias="jobId", description="Unique job identifier")
    status: str = Field(..., description="Current job status")
    callback_url: HttpUrl = Field(..., alias="callbackUrl", description="Webhook URL for job notifications")
    confidence: Optional[float] = Field(
        None,
        ge=0.0,
        le=100.0,
        description="OCR confidence score (only present when COMPLETED)"
    )
    result_url: Optional[str] = Field(
        None,
        alias="resultUrl",
        description="S3 URL of extracted JSON (only present when COMPLETED)"
    )
    error_message: Optional[str] = Field(
        None,
        alias="errorMessage",
        description="Error message (only present when FAILED)"
    )
    ocr_processing_time_seconds: Optional[float] = Field(
        None,
        alias="ocrProcessingTimeSeconds",
        description="OCR processing time in seconds (only present when COMPLETED)"
    )
    llm_processing_time_seconds: Optional[float] = Field(
        None,
        alias="llmProcessingTimeSeconds",
        description="LLM processing time in seconds (only present when COMPLETED)"
    )
    llm_token_usage: Optional[dict] = Field(
        None,
        alias="llmTokenUsage",
        description="LLM token usage metrics (only present when COMPLETED)"
    )
    webhook_delivered: Optional[bool] = Field(
        None,
        alias="webhookDelivered",
        description="Whether webhook was successfully delivered (only present when COMPLETED or FAILED)"
    )
    webhook_delivered_at: Optional[str] = Field(
        None,
        alias="webhookDeliveredAt",
        description="ISO 8601 timestamp of webhook delivery (only present if webhook was delivered)"
    )

    class Config:
        populate_by_name = True
        json_schema_extra = {
            "example": {
                "jobId": "abc123",
                "status": "COMPLETED",
                "callbackUrl": "https://api.example.com/webhook/job-complete",
                "confidence": 92.5,
                "resultUrl": "s3://bucket/results/abc123.json",
                "webhookDelivered": True,
                "webhookDeliveredAt": "2025-10-03T14:30:00Z"
            }
        }
