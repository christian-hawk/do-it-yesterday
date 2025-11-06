"""Enumerations for the OCR + LLM Pipeline."""

from enum import Enum


class JobStatus(str, Enum):
    """Job status enumeration.

    Used across all modules to maintain consistent status values.
    """
    PENDING = "PENDING"
    RUNNING = "RUNNING"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"
    REJECTED = "REJECTED"
