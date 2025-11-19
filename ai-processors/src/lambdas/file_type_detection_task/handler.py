"""File type detection Lambda handler.

Downloads file from S3, detects type via extension + MIME validation,
updates DynamoDB, and returns inputType for Step Functions routing.
"""

import os
import boto3
from urllib.parse import urlparse

from src.shared.models.enums import DocumentInputType, JobStatus
from src.shared.services.dynamodb_service import DynamoDBService
from .file_type_utils import detect_file_type


def lambda_handler(event, context):
    """Handle file type detection task.

    Args:
        event: Step Functions event with jobId and fileUrl
        context: Lambda context

    Returns:
        dict: {"inputType": "PDF"|"XLS"|"XLSX"}

    Raises:
        ValueError: If file type validation fails
        ClientError: If S3 download fails
    """
    table_name = os.environ['JOBS_TABLE_NAME']
    job_id = event['jobId']
    file_url = event['fileUrl']

    parsed_url = urlparse(file_url)
    bucket = parsed_url.netloc
    key = parsed_url.path.lstrip('/')

    s3_client = boto3.client('s3')
    response = s3_client.get_object(Bucket=bucket, Key=key)
    file_bytes = response['Body'].read()

    filename = key.split('/')[-1]
    input_type = detect_file_type(filename, file_bytes)

    dynamodb_service = DynamoDBService(table_name=table_name)
    dynamodb_service.update_job(
        job_id,
        {
            'input_type': input_type,
            'status': JobStatus.RUNNING
        }
    )

    return {"inputType": input_type.value}
