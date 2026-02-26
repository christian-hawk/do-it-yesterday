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


class DocumentInputType(str, Enum):
    """Document input type enumeration.

    Represents the original input format received by the pipeline.
    This allows branching behaviour (e.g., PDF OCR vs. spreadsheet parsing)
    while keeping a single high-level workflow.
    """

    PDF = "PDF"
    XLSX = "XLSX"
    XLS = "XLS"
    JPEG = "JPEG"
    PNG = "PNG"
    CONSOLIDATION = "CONSOLIDATION"