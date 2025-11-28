"""S3 service for document and result storage.

Provides high-level S3 operations for uploading/downloading processing results.
"""

import boto3
from typing import Optional
from botocore.exceptions import ClientError


class S3Service:
    """Service for S3 operations."""

    def __init__(self, endpoint_url: Optional[str] = None):
        """Initialize S3 service.

        Args:
            endpoint_url: Optional endpoint URL (for LocalStack).
        """
        self.client = boto3.client('s3', endpoint_url=endpoint_url)

    def upload(self, bucket: str, key: str, content: str) -> None:
        """Upload content to S3.

        Args:
            bucket: S3 bucket name.
            key: S3 object key.
            content: String content to upload.

        Raises:
            ClientError: If upload fails.
        """
        self.client.put_object(
            Bucket=bucket,
            Key=key,
            Body=content.encode('utf-8'),
            ContentType='application/json'
        )

    def download(self, bucket: str, key: str, as_bytes: bool = False) -> str | bytes:
        """Download content from S3.

        Args:
            bucket: S3 bucket name.
            key: S3 object key.

        Returns:
            String content from S3 object.

        Raises:
            ClientError: If download fails (e.g., key not found).
        """
        response = self.client.get_object(Bucket=bucket, Key=key)
        if as_bytes:
            return response['Body'].read()
        else:
            return response['Body'].read().decode('utf-8')

    def generate_url(self, bucket: str, key: str) -> str:
        """Generate S3 URL for an object.

        Args:
            bucket: S3 bucket name.
            key: S3 object key.

        Returns:
            S3 URL in format "s3://bucket/key".
        """
        return f"s3://{bucket}/{key}"
