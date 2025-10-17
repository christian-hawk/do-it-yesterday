"""Configuration management utility.

Loads environment variables and provides typed configuration object.
"""

import os
from dataclasses import dataclass
from typing import Optional


@dataclass
class Config:
    """Application configuration."""
    aws_endpoint_url: Optional[str]
    aws_region: str
    jobs_table_name: str
    bucket_name: str
    gemini_api_key: Optional[str]


def get_config() -> Config:
    """Load configuration from environment variables.

    Returns:
        Config object with all environment variables.

    Raises:
        ValueError: If required environment variables are missing.
    """
    # Required variables
    aws_region = os.getenv("AWS_REGION")
    jobs_table_name = os.getenv("JOBS_TABLE_NAME")
    bucket_name = os.getenv("BUCKET_NAME")

    if not aws_region:
        raise ValueError("AWS_REGION environment variable is required")
    if not jobs_table_name:
        raise ValueError("JOBS_TABLE_NAME environment variable is required")
    if not bucket_name:
        raise ValueError("BUCKET_NAME environment variable is required")

    # Optional variables
    aws_endpoint_url = os.getenv("AWS_ENDPOINT_URL")  # Only for LocalStack
    gemini_api_key = os.getenv("GEMINI_API_KEY")  # Optional for testing

    return Config(
        aws_endpoint_url=aws_endpoint_url,
        aws_region=aws_region,
        jobs_table_name=jobs_table_name,
        bucket_name=bucket_name,
        gemini_api_key=gemini_api_key
    )
