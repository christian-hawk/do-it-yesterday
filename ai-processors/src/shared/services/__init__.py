"""Shared services for AWS resource interactions.

This module provides high-level service abstractions for:
- S3 (document and result storage)
- DynamoDB (job record persistence)
"""

from .s3_service import S3Service
from .dynamodb_service import DynamoDBService

__all__ = [
    "S3Service",
    "DynamoDBService",
]
