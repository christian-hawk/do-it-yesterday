"""
E2E shared helper functions and constants
"""
import json
import os
import time
from typing import Dict, Any

import boto3
import pytest
import requests
from pytest_httpserver import HTTPServer

# Configuration from environment (None = real AWS, set = LocalStack)
ENDPOINT_URL = os.environ.get("AWS_ENDPOINT_URL") or None
BUCKET_NAME = os.environ.get("BUCKET_NAME", "doc-pipe-poc-bucket")
TABLE_NAME = os.environ.get("JOBS_TABLE_NAME", "JobsTable")
POLLING_INTERVAL = 5  # seconds
POLLING_TIMEOUT = 600  # 10 minutes (for large documents)
AWS_REGION = os.environ.get("AWS_REGION", "eu-central-1")

# AWS clients - endpoint_url=None uses real AWS
s3_client = boto3.client("s3", endpoint_url=ENDPOINT_URL, region_name=AWS_REGION)
dynamodb = boto3.resource("dynamodb", endpoint_url=ENDPOINT_URL, region_name=AWS_REGION)
table = dynamodb.Table(TABLE_NAME)
lambda_client = boto3.client("lambda", endpoint_url=ENDPOINT_URL, region_name=AWS_REGION)
apigateway_client = boto3.client(
    "apigateway", endpoint_url=ENDPOINT_URL, region_name=AWS_REGION
)
VALID_INVOICE_FILE_URL = f"s3://{BUCKET_NAME}/test-docs/sample_invoice.pdf"


def get_api_base_url() -> str:
    """Get the API base URL dynamically (env var, Lambda Function URL, or API Gateway)."""
    # First: explicit environment variable
    if os.environ.get("API_BASE_URL"):
        return os.environ["API_BASE_URL"].rstrip("/")

    # Second: Lambda Function URL
    try:
        function_name = os.environ.get("API_FUNCTION_NAME", "api-handler")
        response = lambda_client.get_function_url_config(FunctionName=function_name)
        function_url = response.get("FunctionUrl", "")
        if function_url and function_url != "None":
            return function_url.rstrip("/")
    except Exception:
        pass

    # Third: API Gateway (LocalStack only)
    if ENDPOINT_URL:
        response = apigateway_client.get_rest_apis()
        if response.get("items"):
            api_id = response["items"][0]["id"]
            return f"{ENDPOINT_URL}/restapis/{api_id}/dev/_user_request_"

    raise RuntimeError(
        "API URL not configured. Set API_BASE_URL or deploy Lambda Function URL."
    )


API_BASE_URL = get_api_base_url()


def load_schema(schema_name: str) -> Dict[str, Any]:
    """Load a JSON schema from fixtures."""
    response = s3_client.get_object(
        Bucket=BUCKET_NAME,
        Key=f"test-schemas/{schema_name}.json",
    )
    return json.loads(response["Body"].read())

VALID_INVOICE_SCHEMA = load_schema("invoice")

def create_job(file_url: str, schema: Dict[str, Any], callback_url: str) -> Dict[str, Any]:
    """Create a new processing job via API."""
    payload = {"fileUrl": file_url, "schema": schema, "callbackUrl": callback_url}

    response = requests.post(
        f"{API_BASE_URL}/jobs",
        json=payload,
        headers={"Content-Type": "application/json"},
    )
    assert response.status_code == 202, f"Expected 202, got {response.status_code}: {response.text}"
    return response.json()


def get_job(job_id: str) -> Dict[str, Any]:
    """Get job status via API."""
    response = requests.get(f"{API_BASE_URL}/jobs/{job_id}")
    assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
    return response.json()


def poll_job_completion(
    job_id: str, timeout: int = POLLING_TIMEOUT, allow_failure: bool = False
    ) -> Dict[str, Any]:
    """Poll job status until COMPLETED or FAILED."""
    start_time = time.time()

    while time.time() - start_time < timeout:
        job = get_job(job_id)
        status = job["status"]

        print(f"⏳ Job {job_id[:8]}... status: {status}")

        if status == "COMPLETED":
            print(f"✅ Job completed in {time.time() - start_time:.1f}s")
            return job
        elif status == "FAILED":
            if allow_failure:
                print(f"✅ Job failed as expected in {time.time() - start_time:.1f}s")
                return job
            error_msg = job.get("errorMessage", "No error message")
            pytest.fail(f"Job failed: {error_msg}")
            return job  # satisfies type checker

        time.sleep(POLLING_INTERVAL)

    pytest.fail(f"Job did not complete within {timeout}s timeout")
    return {}  # satisfies type checker


def get_result_from_s3(result_url: str) -> Dict[str, Any]:
    """Retrieve result JSON from S3."""
    # Parse S3 URL: s3://bucket/key
    assert result_url.startswith("s3://"), f"Invalid S3 URL: {result_url}"
    parts = result_url[5:].split("/", 1)
    bucket, key = parts[0], parts[1]

    response = s3_client.get_object(Bucket=bucket, Key=key)
    return json.loads(response["Body"].read())


def get_dynamodb_record(job_id: str) -> Dict[str, Any]:
    """Get job record from DynamoDB."""
    response = table.get_item(Key={"jobId": job_id})
    assert "Item" in response, f"Job {job_id} not found in DynamoDB"
    return response["Item"]


def find_webhook_payload_by_job_id(webhook_server: HTTPServer, job_id: str) -> Dict[str, Any]:
    """Find webhook payload for specific job ID from server logs.

    Iterates through all received requests to find the one matching the job_id,
    avoiding race conditions with stray requests from other tests.

    Note: webhook_server.log is a list of (request, response) tuples.
    """
    for request, _ in webhook_server.log:
        try:
            payload = request.get_json()
            if payload and payload.get("jobId") == job_id:
                return payload
        except Exception:
            continue

    return None
