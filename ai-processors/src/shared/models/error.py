"""Error response models."""

from typing import Optional
from pydantic import BaseModel, Field


class ErrorResponse(BaseModel):
    """Standardized error response for all API endpoints.

    As specified in PRD section 7, all errors should follow this format.
    """
    error_code: str = Field(..., alias="errorCode", description="Machine-readable error code")
    message: str = Field(..., description="Human-readable error message")

    class Config:
        populate_by_name = True
        json_schema_extra = {
            "example": {
                "errorCode": "INVALID_REQUEST",
                "message": "The fileUrl field is required"
            }
        }


class WorkflowError(BaseModel):
    """Step Functions error handling model.

    Used by the Persistence task when handling workflow failures.
    Contains error details captured from Step Functions Catch blocks.
    """
    error_type: str = Field(..., description="Error type/name from Step Functions")
    cause: str = Field(..., description="Error cause/message with details")
    failed_task: Optional[str] = Field(
        None,
        description="Which task failed (OCR, LLM, or Persistence)"
    )

    class Config:
        json_schema_extra = {
            "example": {
                "error_type": "States.TaskFailed",
                "cause": "Lambda function returned error: Connection timeout",
                "failed_task": "LLM"
            }
        }
