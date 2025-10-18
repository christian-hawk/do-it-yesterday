"""Validation result contract models."""

from typing import Any, Dict, Literal, Optional
from pydantic import BaseModel, Field


class ValidationError(BaseModel):
    """Individual validation error.

    Represents a single validation failure from JSON Schema validation.
    Used to track specific issues in LLM-extracted data that don't match the schema.
    """
    path: str = Field(..., description="JSON path to the error (e.g., '$.client_name')")
    message: str = Field(..., description="Human-readable error message")

    class Config:
        json_schema_extra = {
            "example": {
                "path": "$.main_contacts[0].email",
                "message": "'invalid-email' is not a 'email'"
            }
        }


class ValidationResult(BaseModel):
    """Validation result for LLM-extracted JSON.

    Contains validation status and optional error information.
    Only two statuses allowed: VALID or LOW_CONFIDENCE.
    """
    validation_status: Literal["VALID", "LOW_CONFIDENCE"] = Field(
        ...,
        description="Validation status: VALID or LOW_CONFIDENCE"
    )
    validation_error: Optional[str] = Field(
        None,
        description="Error message if validation failed"
    )


class ConversationAttempt(BaseModel):
    """Single LLM extraction attempt with prompts and results.

    Tracks one attempt to extract structured data, including:
    - The prompts used (system and user separated)
    - LLM response
    - Validation outcome
    - Performance metrics
    """
    attempt_number: int = Field(..., ge=1, le=3, description="Attempt number (1-3)")
    timestamp: str = Field(..., description="ISO 8601 timestamp of attempt")
    system_prompt: str = Field(..., description="System prompt for LLM")
    user_prompt: str = Field(..., description="User prompt for LLM")
    response: Dict[str, Any] = Field(..., description="LLM JSON response")
    validation_result: Dict[str, Any] = Field(..., description="Validation outcome")
    token_usage: Dict[str, int] = Field(..., description="Token usage statistics")
    processing_time_seconds: float = Field(..., gt=0, description="Processing time in seconds")
