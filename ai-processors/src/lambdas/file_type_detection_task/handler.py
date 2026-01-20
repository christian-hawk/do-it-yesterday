"""File type detection Lambda handler.

Downloads file from S3, detects type via extension + MIME validation,
updates DynamoDB, and returns inputType for Step Functions routing.
"""

import os
from urllib.parse import urlparse

from src.shared.models.enums import DocumentInputType
from src.shared.services.dynamodb_service import DynamoDBService
from src.shared.services.s3_service import S3Service
from .file_type_utils import detect_file_type

ENDPOINT_URL = os.environ.get('AWS_ENDPOINT_URL')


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

    parsed_file_url = urlparse(file_url)
    bucket = parsed_file_url.netloc
    key = parsed_file_url.path.lstrip('/')

    s3_service = S3Service(endpoint_url=ENDPOINT_URL)
    file_bytes = s3_service.download(bucket, key, as_bytes=True)
   
    filename = key.split('/')[-1]
    input_type: DocumentInputType = detect_file_type(filename, file_bytes)

    dynamodb_service = DynamoDBService(table_name=table_name)
    dynamodb_service.update_job(
        job_id,
        {
            'input_type': input_type
        }
    )

    return {"inputType": input_type.value}
