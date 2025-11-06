"""Pydantic models for LLM conversation session tracking.

The session file is stored in S3 at sessions/{job_id}/conversation.json and tracks
the complete conversation history between user and LLM across retry attempts.
"""

from typing import Dict
from pydantic import BaseModel, Field


class ConversationMessage(BaseModel):
    """A single conversation turn with user message and model response.

    Attributes:
        user: User message text (document or retry feedback)
        model: Model response as JSON string
    """
    user: str = Field(..., description="User message (document or retry feedback)")
    model: str = Field(..., description="Model response as JSON string")
    processing_time_seconds: float = Field(..., ge=0, description="Processing time in seconds")
    token_usage: Dict[str, int] = Field(..., description="Token usage metrics")

class Conversation(BaseModel):
    """A conversation between user and model.

    Attributes:
        messages: List of conversation messages
    """
    job_id: str = Field(..., description="Job identifier")
    messages: list[ConversationMessage] = Field(..., description="List of conversation messages")
    total_processing_time_seconds: float = Field(..., ge=0, description="Total processing time in seconds")
    total_token_usage: Dict[str, int] = Field(..., description="Total token usage metrics")
