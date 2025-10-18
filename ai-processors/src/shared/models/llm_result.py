"""LLM Result contract models."""

from pydantic import BaseModel, Field
from .validation_result import ValidationResult


class LLMTokenUsage(BaseModel):
    """Token usage metrics from LLM API calls."""
    prompt_tokens: int = Field(..., ge=0, description="Number of tokens in the prompt")
    completion_tokens: int = Field(..., ge=0, description="Number of tokens in the completion")

    class Config:
        json_schema_extra = {
            "example": {
                "prompt_tokens": 1200,
                "completion_tokens": 350
            }
        }


class LLMResult(BaseModel):
    """Contract for LLM/Extraction module output.

    IMPORTANT: This model does NOT include extracted_data to avoid Step Functions
    payload size limits (256KB). The extracted JSON is stored in S3 and only the
    S3 reference is passed through the workflow.

    Includes validation_result and s3_session_key for tracking validation attempts
    and storing conversation history.
    """
    job_id: str = Field(..., description="Unique job identifier")
    s3_result_key: str = Field(..., description="S3 key where extracted JSON is stored")
    s3_session_key: str = Field(..., description="S3 key where conversation session JSON is stored")
    llm_processing_time_seconds: float = Field(..., gt=0, description="Time taken for LLM processing in seconds")
    token_usage: LLMTokenUsage = Field(..., description="Token usage metrics from LLM API")
    validation_result: ValidationResult = Field(..., description="Validation outcome after retry attempts")

    class Config:
        json_schema_extra = {
            "example": {
                "job_id": "abc123",
                "s3_result_key": "results/abc123/extracted-data.json",
                "s3_session_key": "sessions/abc123/conversation.json",
                "llm_processing_time_seconds": 5.8,
                "token_usage": {
                    "prompt_tokens": 1200,
                    "completion_tokens": 350
                },
                "validation_result": {
                    "validation_status": "VALID",
                    "validation_error": None
                }
            }
        }
