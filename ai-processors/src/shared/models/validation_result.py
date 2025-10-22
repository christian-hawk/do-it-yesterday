"""Validation result contract models."""

from typing import Any, Dict, List, Literal, Optional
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