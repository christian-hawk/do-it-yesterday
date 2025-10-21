"""LLM Result contract models."""

from pydantic import BaseModel, Field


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

    Note: validation_result is NOT part of LLMResult - it's added to the Step Functions
    state by the ValidationTask (Phase 2).
    s3_session_key will be added in Phase 3 when retry logic is implemented.
    """
    job_id: str = Field(..., description="Unique job identifier")
    s3_result_key: str = Field(..., description="S3 key where the last (valid) extracted JSON is stored")
    s3_conversation_key: str = Field(..., description="S3 key where the conversation is stored")
    llm_processing_time_seconds: float = Field(..., gt=0, description="Time taken for LLM processing in seconds")
    token_usage: LLMTokenUsage = Field(..., description="Token usage metrics from LLM API")
    retry_count: int = Field(..., description="Number of retries used to extract the data")
    class Config:
        extra = 'forbid'  # Reject extra fields to enforce contract integrity
        json_schema_extra = {
            "example": {
                "job_id": "abc123",
                "s3_conversation_key": "conversations/abc123/conversation.json",
                "s3_result_key": "results/abc123/extracted-data.json",
                "llm_processing_time_seconds": 5.8,
                "retry_count": 0,
                "token_usage": {
                    "prompt_tokens": 1200,
                    "completion_tokens": 350
                }
            }
        }
