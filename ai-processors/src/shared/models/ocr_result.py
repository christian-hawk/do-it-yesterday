"""OCR Result contract model."""

from typing import Optional
from pydantic import BaseModel, Field


class OCRResult(BaseModel):
    """Contract for OCR module output.

    IMPORTANT: This model does NOT include raw_text to avoid Step Functions
    payload size limits (256KB). The raw text is stored in S3 and only the
    S3 reference is passed through the workflow.
    """
    job_id: str = Field(..., description="Unique job identifier")
    confidence: float = Field(..., ge=0.0, le=100.0, description="Average OCR confidence score (0-100)")
    s3_raw_result_key: str = Field(..., description="S3 key where raw OCR JSON is stored")
    ocr_processing_time_seconds: float = Field(..., gt=0, description="Time taken for OCR processing in seconds")
    page_count: Optional[int] = Field(None, description="Number of pages in the document")

    class Config:
        json_schema_extra = {
            "example": {
                "job_id": "abc123",
                "confidence": 95.5,
                "s3_raw_result_key": "ocr-results/abc123/textract-raw.json",
                "ocr_processing_time_seconds": 2.5,
                "page_count": 3
            }
        }
