"""Shared models and contracts for the OCR + LLM Pipeline.

This module exports all contract models that serve as interface boundaries
between the Ingestion, OCR, LLM, and Persistence modules.

Design Principles:
- Contracts pass only S3 references, not large data payloads
- Enables module replacement without breaking the pipeline
- Ensures Step Functions payloads stay under 256KB limit
"""

from .enums import JobStatus
from .ocr_result import OCRResult
from .llm_result import LLMResult, LLMTokenUsage
from .job_record import JobRecord
from .api_models import (
    CreateJobRequest,
    CreateJobResponse,
    GetJobResponse
)
from .webhook_models import (
    WebhookSuccessPayload,
    WebhookFailurePayload
)
from .error import ErrorResponse, WorkflowError

__all__ = [
    # Enums
    "JobStatus",

    # OCR Module Contract
    "OCRResult",

    # LLM Module Contracts
    "LLMResult",
    "LLMTokenUsage",

    # DynamoDB Schema
    "JobRecord",

    # API Models
    "CreateJobRequest",
    "CreateJobResponse",
    "GetJobResponse",

    # Webhook Models
    "WebhookSuccessPayload",
    "WebhookFailurePayload",

    # Error Handling
    "ErrorResponse",
    "WorkflowError",
]
