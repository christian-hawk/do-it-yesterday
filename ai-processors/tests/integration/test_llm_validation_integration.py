import json
import os
import boto3
import pytest
from src.lambdas.llm_validation_task.handler import lambda_handler

LOCALSTACK_ENDPOINT = os.environ.get('AWS_ENDPOINT_URL', 'http://localhost:4566')
AWS_REGION = os.environ.get('AWS_REGION', 'us-east-1')


@pytest.fixture
def s3_client():
    return boto3.client('s3', endpoint_url=LOCALSTACK_ENDPOINT, region_name=AWS_REGION)


@pytest.fixture
def valid_extracted_data():
    return {"name": "John Doe", "age": 30}


@pytest.fixture
def invalid_extracted_data():
    return {"age": "thirty"}


@pytest.fixture
def schema():
    return {
        "type": "object",
        "properties": {
            "name": {"type": "string"},
            "age": {"type": "number"}
        },
        "required": ["name"]
    }


@pytest.fixture
def existing_session():
    return {
        "jobId": "integration-test-123",
        "schema": {
            "type": "object",
            "properties": {
                "name": {"type": "string"},
                "age": {"type": "number"}
            }
        },
        "attempts": [
            {
                "attemptNumber": 1,
                "timestamp": "2025-10-20T10:00:00Z",
                "systemPrompt": "Extract data from document",
                "userPrompt": "Document text here",
                "response": {"name": "John Doe", "age": 30},
                "tokenUsage": {"prompt_tokens": 150, "completion_tokens": 20},
                "processingTimeSeconds": 2.5
            }
        ],
        "totalProcessingTimeSeconds": 2.5,
        "totalTokenUsage": {"prompt_tokens": 150, "completion_tokens": 20}
    }

