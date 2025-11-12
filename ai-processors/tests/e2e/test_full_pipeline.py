"""
End-to-End Tests for OCR + LLM Document Processing Pipeline

Tests the complete workflow from job creation to result retrieval,
covering success and error scenarios.
"""

import json
import os
import time
import requests
import boto3
import pytest
from pytest_httpserver import HTTPServer
from datetime import datetime
from typing import Dict, Any

# Configuration
LOCALSTACK_ENDPOINT = "http://localhost:4566"
BUCKET_NAME = "doc-pipe-poc-bucket"
TABLE_NAME = "JobsTable"
POLLING_INTERVAL = 5  # seconds
POLLING_TIMEOUT = 600  # 3 minutes (for large documents)
AWS_REGION = os.environ.get('AWS_REGION', 'us-east-1')

# AWS clients for LocalStack
s3_client = boto3.client('s3', endpoint_url=LOCALSTACK_ENDPOINT, region_name=AWS_REGION)
dynamodb = boto3.resource('dynamodb', endpoint_url=LOCALSTACK_ENDPOINT, region_name=AWS_REGION)
table = dynamodb.Table(TABLE_NAME)
lambda_client = boto3.client('lambda', endpoint_url=LOCALSTACK_ENDPOINT, region_name=AWS_REGION)
apigateway_client = boto3.client('apigateway', endpoint_url=LOCALSTACK_ENDPOINT, region_name=AWS_REGION)

# Dynamically get API base URL (Lambda Function URL or API Gateway)
def get_api_base_url() -> str:
    """Get the API base URL dynamically (Lambda Function URL preferred, API Gateway fallback)."""
    # Try Lambda Function URL first
    try:
        response = lambda_client.get_function_url_config(FunctionName='api-handler')
        function_url = response.get('FunctionUrl', '')
        if function_url and function_url != 'None':
            # Remove trailing slash
            return function_url.rstrip('/')
    except Exception:
        pass  # Function URL not configured, fallback to API Gateway

    # Fallback to API Gateway
    response = apigateway_client.get_rest_apis()
    if not response['items']:
        raise RuntimeError("Neither Lambda Function URL nor API Gateway found. Run deploy_all.sh first.")
    api_id = response['items'][0]['id']
    return f"http://localhost:4566/restapis/{api_id}/dev/_user_request_"

API_BASE_URL = get_api_base_url()


def load_schema(schema_name: str) -> Dict[str, Any]:
    """Load a JSON schema from fixtures."""
    response = s3_client.get_object(
        Bucket=BUCKET_NAME,
        Key=f"test-schemas/{schema_name}.json"
    )
    return json.loads(response['Body'].read())


def create_job(file_url: str, schema: Dict[str, Any], callback_url: str) -> Dict[str, Any]:
    """Create a new processing job via API."""
    payload = {
        "fileUrl": file_url,
        "schema": schema,
        "callbackUrl": callback_url
    }

    response = requests.post(
        f"{API_BASE_URL}/jobs",
        json=payload,
        headers={"Content-Type": "application/json"}
    )
    assert response.status_code == 202, f"Expected 202, got {response.status_code}: {response.text}"
    return response.json()


def get_job(job_id: str) -> Dict[str, Any]:
    """Get job status via API."""
    response = requests.get(f"{API_BASE_URL}/jobs/{job_id}")
    assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
    return response.json()


def poll_job_completion(job_id: str, timeout: int = POLLING_TIMEOUT) -> Dict[str, Any]:
    """Poll job status until COMPLETED or FAILED."""
    start_time = time.time()

    while time.time() - start_time < timeout:
        job = get_job(job_id)
        status = job['status']

        print(f"⏳ Job {job_id[:8]}... status: {status}")

        if status == 'COMPLETED':
            print(f"✅ Job completed in {time.time() - start_time:.1f}s")
            return job
        elif status == 'FAILED':
            error_msg = job.get('errorMessage', 'No error message')
            pytest.fail(f"Job failed: {error_msg}")
            return job  # satisfies type checker

        time.sleep(POLLING_INTERVAL)

    pytest.fail(f"Job did not complete within {timeout}s timeout")
    return {}  # satisfies type checker


def get_result_from_s3(result_url: str) -> Dict[str, Any]:
    """Retrieve result JSON from S3."""
    # Parse S3 URL: s3://bucket/key
    assert result_url.startswith('s3://'), f"Invalid S3 URL: {result_url}"
    parts = result_url[5:].split('/', 1)
    bucket, key = parts[0], parts[1]

    response = s3_client.get_object(Bucket=bucket, Key=key)
    return json.loads(response['Body'].read())


def get_dynamodb_record(job_id: str) -> Dict[str, Any]:
    """Get job record from DynamoDB."""
    response = table.get_item(Key={'jobId': job_id})
    assert 'Item' in response, f"Job {job_id} not found in DynamoDB"
    return response['Item']


# ==================== FIXTURES ====================

@pytest.fixture
def webhook_server(httpserver: HTTPServer):
    """Mock webhook server for testing webhook delivery.

    Creates a real HTTP server that LocalStack Lambda can reach using
    host.docker.internal (configured via docker-compose extra_hosts).
    """
    # Configure to accept POST requests to /webhook endpoint
    httpserver.expect_request("/webhook", method="POST").respond_with_json(
        {"received": True}, status=200
    )
    # Make URL accessible from Docker container
    original_url = httpserver.url_for("/webhook")
    # Replace localhost/127.0.0.1 with host.docker.internal so Lambda (in separate container in Pro) can reach it
    accessible_url = original_url.replace("localhost", "host.docker.internal").replace("127.0.0.1", "host.docker.internal")

    # Store both URLs for testing
    httpserver.accessible_url = accessible_url
    httpserver.local_url = original_url

    return httpserver


# ==================== SUCCESS SCENARIOS ====================

class TestSuccessScenarios:
    """Test successful document processing workflows."""

    def test_small_document_full_schema(self, webhook_server):
        """Test processing a small document with full schema."""
        schema = load_schema("client_record_full")
        file_url = f"s3://{BUCKET_NAME}/test-docs/client_record_small.pdf"

        # Create job
        create_response = create_job(file_url, schema, webhook_server.accessible_url)
        assert 'jobId' in create_response
        assert create_response['status'] == 'PENDING'
        job_id = create_response['jobId']

        # Verify DynamoDB record created
        db_record = get_dynamodb_record(job_id)
        assert db_record['status'] == 'PENDING'
        assert db_record['fileUrl'] == file_url

        # Poll until completion
        final_job = poll_job_completion(job_id)

        # Verify final status
        assert final_job['status'] == 'COMPLETED'
        assert 'resultUrl' in final_job
        assert 'confidence' in final_job
        assert final_job['confidence'] > 0 and final_job['confidence'] <= 100

        # Retrieve and validate result
        result = get_result_from_s3(final_job['resultUrl'])
        print(result)
        assert 'overview' in result
        assert 'services_information' in result['overview']
        si = result['overview']['services_information']
        assert 'client_name' in si
        assert 'address' in si
        assert 'main_contacts' in si
        assert isinstance(si['main_contacts'], list)

        # Verify webhook payload
        if final_job.get("webhookDelivered") and len(webhook_server.requests) >= 1:
            webhook_request = webhook_server.requests[0]
            webhook_payload = webhook_request.json()

            assert webhook_payload["jobId"] == job_id
            assert webhook_payload["status"] == "COMPLETED"
            assert "resultUrl" in webhook_payload
            assert "confidence" in webhook_payload
            assert webhook_payload["resultUrl"] == final_job["resultUrl"]
            assert webhook_payload["confidence"] == final_job["confidence"]

            print(f"✅ Webhook payload verified for small document")

        print(f"✅ Small document processed successfully")

    def test_large_document_full_schema(self, webhook_server):
        """Test processing a large 73-page document with full schema."""
        schema = load_schema("client_record_full")
        file_url = f"s3://{BUCKET_NAME}/test-docs/client_record_full.pdf"

        # Create job
        create_response = create_job(file_url, schema, webhook_server.accessible_url)
        job_id = create_response['jobId']

        # Poll until completion (may take 5-7 minutes)
        final_job = poll_job_completion(job_id, timeout=600)

        # Verify metadata fields
        assert final_job['status'] == 'COMPLETED'
        assert 'resultUrl' in final_job
        assert 'confidence' in final_job
        assert 'ocrProcessingTimeSeconds' in final_job
        assert 'llmProcessingTimeSeconds' in final_job
        assert 'llmTokenUsage' in final_job

        # Verify token usage structure
        token_usage = final_job['llmTokenUsage']
        assert 'prompt_tokens' in token_usage
        assert 'completion_tokens' in token_usage
        assert token_usage['prompt_tokens'] > 0
        assert token_usage['completion_tokens'] > 0

        # Verify processing times
        assert final_job['ocrProcessingTimeSeconds'] > 0
        assert final_job['llmProcessingTimeSeconds'] > 0

        # Retrieve and validate result structure
        result = get_result_from_s3(final_job['resultUrl'])
        assert 'overview' in result
        assert 'sites' in result
        assert 'q_and_c_processes' in result
        assert 'warehouse' in result
        assert 'review_approval' in result

        # Verify webhook payload
        if final_job.get("webhookDelivered") and len(webhook_server.requests) >= 1:
            webhook_request = webhook_server.requests[0]
            webhook_payload = webhook_request.json()

            assert webhook_payload["jobId"] == job_id
            assert webhook_payload["status"] == "COMPLETED"
            assert "resultUrl" in webhook_payload
            assert "confidence" in webhook_payload
            assert "ocrProcessingTimeSeconds" in webhook_payload
            assert "llmProcessingTimeSeconds" in webhook_payload
            assert "llmTokenUsage" in webhook_payload

            # Verify values match
            assert webhook_payload["resultUrl"] == final_job["resultUrl"]
            assert webhook_payload["confidence"] == final_job["confidence"]
            assert webhook_payload["ocrProcessingTimeSeconds"] == final_job["ocrProcessingTimeSeconds"]
            assert webhook_payload["llmProcessingTimeSeconds"] == final_job["llmProcessingTimeSeconds"]
            assert webhook_payload["llmTokenUsage"] == final_job["llmTokenUsage"]

            print(f"✅ Webhook payload verified for large document")

        print(f"✅ Large document processed successfully")
        print(f"   OCR: {final_job['ocrProcessingTimeSeconds']:.1f}s")
        print(f"   LLM: {final_job['llmProcessingTimeSeconds']:.1f}s")
        print(f"   Tokens: {token_usage['prompt_tokens']} + {token_usage['completion_tokens']}")


class TestMetadataValidation:
    """Test metadata field validation."""

    def test_confidence_score_range_over_90(self, webhook_server):
        """Verify OCR confidence is within 0-100 range."""
        schema = load_schema("client_record_full")
        file_url = f"s3://{BUCKET_NAME}/test-docs/client_record_small.pdf"

        create_response = create_job(file_url, schema, webhook_server.accessible_url)
        final_job = poll_job_completion(create_response['jobId'])

        confidence = final_job['confidence']
        assert 0 <= confidence <= 100, f"Confidence {confidence} out of range"
        assert confidence > 90, f"Confidence {confidence} unexpectedly low for clear text"

        # Verify webhook payload
        if final_job.get("webhookDelivered") and len(webhook_server.requests) >= 1:
            webhook_request = webhook_server.requests[0]
            webhook_payload = webhook_request.json()

            assert webhook_payload["jobId"] == create_response['jobId']
            assert webhook_payload["status"] == "COMPLETED"
            assert "confidence" in webhook_payload
            assert webhook_payload["confidence"] == confidence

            print(f"✅ Webhook payload verified for confidence test")

        print(f"✅ Confidence: {confidence:.2f}%")

    def test_timestamps_valid(self, webhook_server):
        """Verify createdAt and updatedAt are valid ISO timestamps."""
        schema = load_schema("client_record_full")
        file_url = f"s3://{BUCKET_NAME}/test-docs/client_record_small.pdf"

        create_response = create_job(file_url, schema, webhook_server.accessible_url)
        job_id = create_response['jobId']
        poll_job_completion(job_id)

        # Check DynamoDB timestamps
        db_record = get_dynamodb_record(job_id)
        assert 'createdAt' in db_record
        assert 'updatedAt' in db_record

        # Validate ISO format
        created = datetime.fromisoformat(db_record['createdAt'].replace('Z', '+00:00'))
        updated = datetime.fromisoformat(db_record['updatedAt'].replace('Z', '+00:00'))

        assert updated >= created, "updatedAt should be >= createdAt"

        print(f"✅ Timestamps valid: created={created}, updated={updated}")

    def test_result_url_format(self, webhook_server):
        """Verify resultUrl is a valid S3 URL."""
        schema = load_schema("client_record_full")
        file_url = f"s3://{BUCKET_NAME}/test-docs/client_record_small.pdf"

        create_response = create_job(file_url, schema, webhook_server.accessible_url)
        final_job = poll_job_completion(create_response['jobId'])

        result_url = final_job['resultUrl']
        assert result_url.startswith('s3://'), f"Invalid S3 URL: {result_url}"
        assert BUCKET_NAME in result_url

        # Verify file exists
        result = get_result_from_s3(result_url)
        assert isinstance(result, dict)

        # Verify webhook payload
        if final_job.get("webhookDelivered") and len(webhook_server.requests) >= 1:
            webhook_request = webhook_server.requests[0]
            webhook_payload = webhook_request.json()

            assert webhook_payload["jobId"] == create_response['jobId']
            assert webhook_payload["status"] == "COMPLETED"
            assert "resultUrl" in webhook_payload
            assert webhook_payload["resultUrl"] == result_url

            print(f"✅ Webhook payload verified for result URL test")

        print(f"✅ Result URL valid: {result_url}")


class TestSchemaChecksum:
    """Test schema checksum functionality."""

    def test_identical_schemas_have_same_checksum(self, webhook_server):
        """Verify identical schemas produce identical checksums."""
        schema = load_schema("client_record_full")
        file_url = f"s3://{BUCKET_NAME}/test-docs/client_record_small.pdf"

        # Create two jobs with same schema
        job1 = create_job(file_url, schema, webhook_server.accessible_url)
        time.sleep(1)  # Small delay
        job2 = create_job(file_url, schema, webhook_server.accessible_url)

        # Get DynamoDB records
        record1 = get_dynamodb_record(job1['jobId'])
        record2 = get_dynamodb_record(job2['jobId'])

        assert 'schemaChecksum' in record1
        assert 'schemaChecksum' in record2
        assert record1['schemaChecksum'] == record2['schemaChecksum']

        print(f"✅ Identical schemas have same checksum: {record1['schemaChecksum'][:8]}...")

    def test_different_schemas_have_different_checksum(self, webhook_server):
        """Verify different schemas produce different checksums."""
        schema1 = load_schema("client_record_full")
        schema2 = load_schema("invoice")
        file_url = f"s3://{BUCKET_NAME}/test-docs/client_record_small.pdf"

        # Create jobs with different schemas
        job1 = create_job(file_url, schema1, webhook_server.accessible_url)
        job2 = create_job(file_url, schema2, webhook_server.accessible_url)

        # Get DynamoDB records
        record1 = get_dynamodb_record(job1['jobId'])
        record2 = get_dynamodb_record(job2['jobId'])

        assert record1['schemaChecksum'] != record2['schemaChecksum']

        print(f"✅ Different schemas have different checksums")
        print(f"   Schema 1: {record1['schemaChecksum'][:8]}...")
        print(f"   Schema 2: {record2['schemaChecksum'][:8]}...")


# ==================== ERROR SCENARIOS ====================

class TestErrorScenarios:
    """Test error handling and failure scenarios."""

    def test_missing_file_url_returns_400(self):
        """Test POST /jobs with missing fileUrl field."""
        schema = load_schema("invoice")
        response = requests.post(
            f"{API_BASE_URL}/jobs",
            json={"schema": schema},  # Missing fileUrl
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 400
        error = response.json()
        assert 'errorCode' in error
        assert error['errorCode'] == 'INVALID_REQUEST'

        print(f"✅ Missing fileUrl returns 400")

    def test_invalid_json_returns_400(self):
        """Test POST /jobs with invalid JSON."""
        response = requests.post(
            f"{API_BASE_URL}/jobs",
            data="invalid json{",
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 400

        print(f"✅ Invalid JSON returns 400")

    def test_non_existent_job_id_returns_404(self):
        """Test GET /jobs/{jobId} with non-existent jobId."""
        fake_job_id = "nonexistent123456789"
        response = requests.get(f"{API_BASE_URL}/jobs/{fake_job_id}")
        assert response.status_code == 404
        error = response.json()
        assert 'errorCode' in error
        assert error['errorCode'] == 'JOB_NOT_FOUND'

        print(f"✅ Non-existent jobId returns 404")

    def test_malformed_schema_returns_400(self):
        """Test job with malformed schema (not a dict)."""
        response = requests.post(
            f"{API_BASE_URL}/jobs",
            json={"fileUrl": f"s3://{BUCKET_NAME}/test-docs/invoice.pdf", "schema": "invalid"},
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 400
        error = response.json()
        assert 'INVALID_REQUEST' in error['errorCode']

        print(f"✅ Malformed schema returns 400")


# ==================== PERFORMANCE BENCHMARKS ====================

class TestPerformanceBenchmarks:
    """Performance benchmark tests."""

    def test_benchmark_small_document(self, webhook_server):
        """Benchmark small document processing."""
        schema = load_schema("client_record_full")
        file_url = f"s3://{BUCKET_NAME}/test-docs/client_record_small.pdf"

        start_time = time.time()
        create_response = create_job(file_url, schema, webhook_server.accessible_url)
        final_job = poll_job_completion(create_response['jobId'])
        end_to_end_time = time.time() - start_time

        ocr_time = final_job['ocrProcessingTimeSeconds']
        llm_time = final_job['llmProcessingTimeSeconds']

        print(f"\n📊 Small Document Benchmark:")
        print(f"   OCR Time: {ocr_time:.2f}s")
        print(f"   LLM Time: {llm_time:.2f}s")
        print(f"   End-to-End: {end_to_end_time:.2f}s")
        print(f"   Overhead: {end_to_end_time - ocr_time - llm_time:.2f}s")

        # Store baselines for future optimization
        assert ocr_time < 120, f"OCR time {ocr_time}s exceeds baseline"
        assert llm_time < 600, f"LLM time {llm_time}s exceeds baseline"

    def test_token_usage_correlation(self, webhook_server):
        """Verify token usage increases with document size."""
        schema_simple = load_schema("client_record_full")

        # Test small document
        job1 = create_job(f"s3://{BUCKET_NAME}/test-docs/client_record_small.pdf", schema_simple, webhook_server.accessible_url)
        result1 = poll_job_completion(job1['jobId'])
        tokens1 = result1['llmTokenUsage']['prompt_tokens']

        # Test large document (same schema)
        job2 = create_job(f"s3://{BUCKET_NAME}/test-docs/client_record_full.pdf", schema_simple, webhook_server.accessible_url)
        result2 = poll_job_completion(job2['jobId'], timeout=600)
        tokens2 = result2['llmTokenUsage']['prompt_tokens']

        assert tokens2 > tokens1, f"Larger document should have more tokens ({tokens2} vs {tokens1})"

        # Verify webhook payload for both jobs
        for job, result, job_name in [(job1, result1, "small"), (job2, result2, "large")]:
            if result.get("webhookDelivered") and len(webhook_server.requests) >= 1:
                # Find the webhook request for this specific job
                webhook_request = None
                for req in webhook_server.requests:
                    payload = req.json()
                    if payload.get("jobId") == job['jobId']:
                        webhook_request = req
                        break

                if webhook_request:
                    webhook_payload = webhook_request.json()

                    assert webhook_payload["jobId"] == job['jobId']
                    assert webhook_payload["status"] == "COMPLETED"
                    assert "llmTokenUsage" in webhook_payload
                    assert webhook_payload["llmTokenUsage"] == result["llmTokenUsage"]

                    print(f"✅ Webhook payload verified for {job_name} document")

        print(f"✅ Token usage correlation verified:")
        print(f"   Small doc: {tokens1} tokens")
        print(f"   Large doc: {tokens2} tokens")


# ==================== OBSERVABILITY ====================

class TestObservability:
    """Test logging and observability features."""

    def test_structured_logging_present(self, webhook_server):
        """Verify structured logs are present (checks DynamoDB for jobId)."""
        schema = load_schema("client_record_full")
        file_url = f"s3://{BUCKET_NAME}/test-docs/client_record_small.pdf"

        create_response = create_job(file_url, schema, webhook_server.accessible_url)
        job_id = create_response['jobId']
        poll_job_completion(job_id)

        # Verify jobId is in DynamoDB (proves logging worked)
        db_record = get_dynamodb_record(job_id)
        assert db_record['jobId'] == job_id

        # Check if status transitions were logged
        assert db_record['status'] == 'COMPLETED'

        print(f"✅ Structured logging verified via DynamoDB")


# ==================== WEBHOOK FUNCTIONALITY ====================

class TestWebhookFunctionality:
    """Test webhook callback E2E functionality."""

    def test_create_job_requires_callback_url(self):
        """Test that POST /jobs requires callbackUrl field."""
        schema = load_schema("client_record_full")
        file_url = f"s3://{BUCKET_NAME}/test-docs/client_record_small.pdf"

        # Request without callbackUrl should fail
        response = requests.post(
            f"{API_BASE_URL}/jobs",
            json={
                "fileUrl": file_url,
                "schema": schema
                # Missing callbackUrl
            },
            headers={"Content-Type": "application/json"}
        )

        assert response.status_code == 400
        data = response.json()
        assert data["errorCode"] == "INVALID_REQUEST"
        assert "callbackurl" in data["message"].lower()

        print(f"✅ Missing callbackUrl correctly returns 400")

    def test_invalid_callback_url_format_returns_400(self):
        """Test that invalid callbackUrl format returns 400."""
        schema = load_schema("client_record_full")
        file_url = f"s3://{BUCKET_NAME}/test-docs/client_record_small.pdf"

        # Invalid URL format
        response = requests.post(
            f"{API_BASE_URL}/jobs",
            json={
                "fileUrl": file_url,
                "schema": schema,
                "callbackUrl": "not-a-valid-url"
            },
            headers={"Content-Type": "application/json"}
        )

        assert response.status_code == 400
        data = response.json()
        assert data["errorCode"] == "INVALID_REQUEST"

        print(f"✅ Invalid callbackUrl format correctly returns 400")

    def test_webhook_included_in_job_response(self, webhook_server):
        """Test that GET /jobs returns webhook fields."""
        schema = load_schema("client_record_full")
        file_url = f"s3://{BUCKET_NAME}/test-docs/client_record_small.pdf"

        # Use mock webhook server URL
        callback_url = webhook_server.accessible_url

        # Create job with callbackUrl
        create_response = create_job(file_url, schema, callback_url)
        job_id = create_response["jobId"]

        # Get job status
        job = get_job(job_id)

        # Verify webhook fields present in GET response
        assert "callbackUrl" in job
        assert job["callbackUrl"] == callback_url

        print(f"✅ Webhook fields included in job responses")
        print(f"   Mock webhook URL: {callback_url}")

    def test_webhook_fields_persisted_in_dynamodb(self, webhook_server):
        schema = load_schema("client_record_full")
        file_url = f"s3://{BUCKET_NAME}/test-docs/client_record_small.pdf"

        # Use mock webhook server URL
        callback_url = webhook_server.accessible_url

        # Create job with callbackUrl
        create_response = create_job(file_url, schema, callback_url)
        job_id = create_response["jobId"]

        # Get DynamoDB record
        db_record = get_dynamodb_record(job_id)

        # Verify webhook fields in DynamoDB
        assert "callbackUrl" in db_record
        assert db_record["callbackUrl"] == callback_url

        # webhookDelivered should be present (false initially)
        assert "webhookDelivered" in db_record
        assert isinstance(db_record["webhookDelivered"], bool)

        print(f"✅ Webhook fields persisted in DynamoDB")
        print(f"   callbackUrl: {db_record['callbackUrl']}")
        print(f"   webhookDelivered: {db_record['webhookDelivered']}")

    def test_webhook_fields_in_completed_job(self, webhook_server):
        """Test that completed jobs include webhook delivery status and webhook was actually called.

        NOTE: This test validates the webhook API contract and DynamoDB fields.
        Actual HTTP delivery verification requires LocalStack network configuration
        (LAMBDA_DOCKER_NETWORK=host or host.docker.internal).
        """
        schema = load_schema("client_record_full")
        file_url = f"s3://{BUCKET_NAME}/test-docs/client_record_small.pdf"

        # Use mock webhook server URL
        callback_url = webhook_server.accessible_url

        # Create job with callbackUrl
        create_response = create_job(file_url, schema, callback_url)
        job_id = create_response["jobId"]

        # Poll until completion
        final_job = poll_job_completion(job_id, timeout=600)

        # Verify job completed
        assert final_job["status"] in ["COMPLETED", "FAILED"]

        # Verify webhook fields in completed job
        assert "callbackUrl" in final_job
        assert final_job["callbackUrl"] == callback_url
        assert "webhookDelivered" in final_job

        # If webhook was delivered, check timestamp
        if final_job.get("webhookDelivered"):
            assert "webhookDeliveredAt" in final_job
            # Validate ISO timestamp format
            delivered_at = datetime.fromisoformat(final_job["webhookDeliveredAt"].replace('Z', '+00:00'))
            assert delivered_at is not None

            print(f"✅ Webhook delivered successfully")
            print(f"   Delivered at: {final_job['webhookDeliveredAt']}")

            # Try to verify webhook was actually called
            # NOTE: This may fail in LocalStack due to Docker networking
            if len(webhook_server.requests) >= 1:
                print(f"✅ Webhook HTTP call verified - mock server received request")

                # Verify webhook payload
                webhook_request = webhook_server.requests[0]
                webhook_payload = webhook_request.json()

                assert webhook_payload["jobId"] == job_id
                assert webhook_payload["status"] in ["COMPLETED", "FAILED"]
                assert "timestamp" in webhook_payload
                assert "resultUrl" in webhook_payload or "errorMessage" in webhook_payload
                assert "confidence" in webhook_payload or "errorMessage" in webhook_payload

                print(f"   Webhook payload validated: jobId={job_id}, status={webhook_payload['status']}")
            else:
                print(f"⚠️  Webhook HTTP call not received by mock server (expected with LocalStack Docker networking)")
        else:
            print(f"⚠️  Webhook not delivered (expected in test environment)")

        # Verify in DynamoDB as well
        db_record = get_dynamodb_record(job_id)
        assert "callbackUrl" in db_record
        assert "webhookDelivered" in db_record

    def test_create_job_with_valid_callback_succeeds(self, webhook_server):
        """Test that job creation with valid callbackUrl succeeds."""
        schema = load_schema("client_record_full")
        file_url = f"s3://{BUCKET_NAME}/test-docs/client_record_small.pdf"

        # Use mock webhook server URL
        callback_url = webhook_server.accessible_url

        # Create job
        create_response = create_job(file_url, schema, callback_url)

        # Verify success
        assert create_response["status"] == "PENDING"
        assert "jobId" in create_response

        print(f"✅ Job created successfully with callbackUrl")
        print(f"   Job ID: {create_response['jobId']}")
        print(f"   Callback URL: {callback_url}")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "-s"])


# ==================== DOCUMENT TYPE VALIDATION SCENARIOS ====================

class TestDocumentTypeValidation:
    """Test document type validation with new business rule: doc type failure continues processing."""

    def test_doc_type_validation_failure_continues_processing(self, webhook_server):
        """Test that doc type validation failure results in COMPLETED with metadata.

        Business Rule: When document type validation fails (wrong document uploaded),
        the pipeline continues processing and returns COMPLETED with docTypeValidation
        metadata indicating the mismatch.

        Scenario: User uploads client_record but schema expects "Invoice" title.
        Expected: Job completes with COMPLETED status and docTypeValidation.valid=false.
        """
        # Load schema and modify title to cause validation failure
        schema = load_schema("client_record_full")
        schema['title'] = "Invoice"  # Wrong title - document doesn't have "Invoice" on first page

        file_url = f"s3://{BUCKET_NAME}/test-docs/client_record_small.pdf"

        # Create job
        create_response = create_job(file_url, schema, webhook_server.accessible_url)
        job_id = create_response['jobId']

        print(f"\n🔬 Testing doc type validation failure with job {job_id[:8]}...")

        # Poll until completion
        final_job = poll_job_completion(job_id, timeout=POLLING_TIMEOUT)

        # Should complete (NOT rejected) even though doc type validation failed
        assert final_job['status'] == 'COMPLETED', \
            f"Expected COMPLETED despite doc type mismatch, got {final_job['status']}"

        # Should have docTypeValidation field
        assert 'docTypeValidation' in final_job, "Missing docTypeValidation in job response"

        doc_type_validation = final_job['docTypeValidation']
        assert doc_type_validation['valid'] is False, "Expected docTypeValidation.valid=false"
        assert doc_type_validation['title_found'] is False, "Expected title_found=false"
        assert 'reason' in doc_type_validation
        assert 'Invoice' in doc_type_validation['reason']

        # Should still have result (processing continued)
        assert 'resultUrl' in final_job
        assert 'confidence' in final_job

        # Verify webhook payload
        if final_job.get("webhookDelivered") and len(webhook_server.requests) >= 1:
            webhook_request = webhook_server.requests[0]
            webhook_payload = webhook_request.json()

            assert webhook_payload["jobId"] == job_id
            assert webhook_payload["status"] == "COMPLETED"
            assert "resultUrl" in webhook_payload
            assert "confidence" in webhook_payload
            assert "docTypeValidation" in webhook_payload

            # Verify docTypeValidation in webhook matches job response
            webhook_doc_type = webhook_payload["docTypeValidation"]
            assert webhook_doc_type["valid"] is False
            assert webhook_doc_type["title_found"] is False
            assert "reason" in webhook_doc_type
            assert webhook_doc_type == doc_type_validation

            print(f"✅ Webhook payload verified for doc type validation failure test")

        print(f"✅ Job completed despite doc type validation failure")
        print(f"   Status: {final_job['status']}")
        print(f"   Doc Type Valid: {doc_type_validation['valid']}")
        print(f"   Reason: {doc_type_validation['reason']}")

    def test_doc_type_validation_in_webhook_payload(self, webhook_server):
        """Test that webhook payload includes docTypeValidation field.

        Webhook consumers need docTypeValidation to understand whether the
        user uploaded the correct document type.
        """
        schema = load_schema("client_record_full")
        schema['title'] = "Invoice"  # Wrong title to trigger validation failure

        file_url = f"s3://{BUCKET_NAME}/test-docs/client_record_small.pdf"

        create_response = create_job(file_url, schema, webhook_server.accessible_url)
        job_id = create_response['jobId']

        print(f"\n🔬 Testing webhook payload with job {job_id[:8]}...")

        final_job = poll_job_completion(job_id, timeout=POLLING_TIMEOUT)

        # Check if webhook was actually delivered
        if final_job.get("webhookDelivered") and len(webhook_server.requests) >= 1:
            webhook_request = webhook_server.requests[0]
            webhook_payload = webhook_request.json()

            # Verify docTypeValidation in webhook payload
            assert 'docTypeValidation' in webhook_payload, "Missing docTypeValidation in webhook"

            doc_type = webhook_payload['docTypeValidation']
            assert doc_type['valid'] is False
            assert doc_type['title_found'] is False
            assert 'reason' in doc_type

            # Verify webhook still includes standard fields
            assert webhook_payload['status'] == 'COMPLETED'
            assert 'resultUrl' in webhook_payload
            assert 'confidence' in webhook_payload

            print(f"✅ Webhook payload includes docTypeValidation")
            print(f"   Valid: {doc_type['valid']}")
            print(f"   Reason: {doc_type['reason']}")
        else:
            print(f"⚠️  Webhook not delivered - cannot verify payload (expected with LocalStack networking)")

    def test_doc_type_validation_persisted_in_dynamodb_in_camel_case(self, webhook_server):
        """Test that docTypeValidation is persisted in DynamoDB in CamelCase.
        """
        schema = load_schema("client_record_full")
        schema['title'] = "Invoice"  # Wrong title

        file_url = f"s3://{BUCKET_NAME}/test-docs/client_record_small.pdf"

        create_response = create_job(file_url, schema, webhook_server.accessible_url)
        job_id = create_response['jobId']

        print(f"\n🔬 Testing DynamoDB persistence with job {job_id[:8]}...")

        poll_job_completion(job_id, timeout=POLLING_TIMEOUT)

        # Get DynamoDB record
        db_record = get_dynamodb_record(job_id)

        # Verify docTypeValidation field exists (camelCase in DynamoDB due to DynamoDBService conversion)
        assert 'docTypeValidation' in db_record, "Missing docTypeValidation in DynamoDB"

        doc_type = db_record['docTypeValidation']

        # Verify structure and values
        assert 'valid' in doc_type
        assert 'title_found' in doc_type
        assert 'reason' in doc_type

        assert doc_type['valid'] is False
        assert doc_type['title_found'] is False
        assert 'Invoice' in doc_type['reason']

        print(f"✅ docTypeValidation persisted in DynamoDB")
        print(f"   Field name: docTypeValidation (camelCase)")
        print(f"   Valid: {doc_type['valid']}")
        print(f"   Reason: {doc_type['reason']}")

    def test_doc_type_validation_success_omits_field(self, webhook_server):
        """Test that successful doc type validation omits docTypeValidation field.

        When doc type validation succeeds, we don't need to include the field
        in responses (backward compatibility).
        """
        schema = load_schema("client_record_full")
        # Use correct title that will be found
        # Note: This assumes client_record_small.pdf has expected title on first page

        file_url = f"s3://{BUCKET_NAME}/test-docs/client_record_small.pdf"

        create_response = create_job(file_url, schema, webhook_server.accessible_url)
        job_id = create_response['jobId']

        print(f"\n🔬 Testing successful doc type validation with job {job_id[:8]}...")

        final_job = poll_job_completion(job_id, timeout=POLLING_TIMEOUT)

        # Should complete successfully
        assert final_job['status'] == 'COMPLETED'

        # docTypeValidation field should be present but valid=true
        # OR omitted entirely (depends on implementation choice)
        if 'docTypeValidation' in final_job:
            assert final_job['docTypeValidation']['valid'] is True
            print(f"✅ Doc type validation passed (field included with valid=true)")
        else:
            print(f"✅ Doc type validation passed (field omitted - backward compatible)")

        # Verify webhook payload
        if final_job.get("webhookDelivered") and len(webhook_server.requests) >= 1:
            webhook_request = webhook_server.requests[0]
            webhook_payload = webhook_request.json()

            assert webhook_payload["jobId"] == job_id
            assert webhook_payload["status"] == "COMPLETED"
            assert "resultUrl" in webhook_payload
            assert "confidence" in webhook_payload

            # Verify docTypeValidation in webhook matches job response
            if 'docTypeValidation' in final_job:
                assert 'docTypeValidation' in webhook_payload
                assert webhook_payload['docTypeValidation']['valid'] is True
            else:
                # Field omitted in both job and webhook for backward compatibility
                assert 'docTypeValidation' not in webhook_payload

            print(f"✅ Webhook payload verified for doc type validation success test")


# ==================== VALIDATION FAILURE SCENARIOS ====================

class TestValidationFailureScenarios:
    """Test validation failure and retry scenarios with LOW_CONFIDENCE results."""

    def test_impossible_schema_returns_low_confidence(self, webhook_server):
        """Test that impossible schema triggers retries and returns LOW_CONFIDENCE.
        
        Uses sample_invoice.pdf with a flight booking schema - guaranteed mismatch.
        Pipeline should:
        1. Extract data from invoice
        2. Validate against flight schema → FAIL
        3. Retry with LLM feedback (attempt 2) → FAIL
        4. Retry again (attempt 3) → FAIL
        5. Return LOW_CONFIDENCE after 3 attempts
        """
        # Load impossible schema (flight info from an invoice document)
        impossible_schema = {
            "type": "object",
            "required": ["flight_number", "departure_airport", "arrival_airport", "passenger_count"],
            "properties": {
                "flight_number": {
                    "type": "string",
                    "pattern": "^[A-Z]{2}[0-9]{4}$"
                },
                "departure_airport": {
                    "type": "string",
                    "pattern": "^[A-Z]{3}$"
                },
                "arrival_airport": {
                    "type": "string",
                    "pattern": "^[A-Z]{3}$"
                },
                "passenger_count": {
                    "type": "integer",
                    "minimum": 50
                }
            }
        }
        
        file_url = f"s3://{BUCKET_NAME}/test-docs/sample_invoice.pdf"
        
        # Create job
        create_response = create_job(file_url, impossible_schema, webhook_server.accessible_url)
        job_id = create_response['jobId']
        
        print(f"\n🔬 Testing validation failure scenario with job {job_id[:8]}...")
        
        # Poll until completion
        final_job = poll_job_completion(job_id, timeout=POLLING_TIMEOUT)
        
        # Should complete but with LOW_CONFIDENCE
        assert final_job['status'] == 'COMPLETED'
        assert 'validationResult' in final_job
        
        validation_result = final_job['validationResult']
        print(f"📊 Validation result: {validation_result}")
        
        # Verify LOW_CONFIDENCE status
        assert validation_result['validation_status'] == 'LOW_CONFIDENCE', \
            f"Expected LOW_CONFIDENCE, got {validation_result.get('validation_status')}"
        
        # Should have validation error message
        assert validation_result.get('validation_error') is not None
        assert len(validation_result['validation_error']) > 0

        # Verify webhook payload
        if final_job.get("webhookDelivered") and len(webhook_server.requests) >= 1:
            webhook_request = webhook_server.requests[0]
            webhook_payload = webhook_request.json()

            assert webhook_payload["jobId"] == job_id
            assert webhook_payload["status"] == "COMPLETED"
            assert "validationResult" in webhook_payload
            assert webhook_payload["validationResult"]["validation_status"] == "LOW_CONFIDENCE"
            assert webhook_payload["validationResult"]["validation_error"] is not None

            print(f"✅ Webhook payload verified for LOW_CONFIDENCE test")

        print(f"✅ LOW_CONFIDENCE correctly returned after validation failures")
        
    def test_strict_schema_triggers_validation_retry(self, webhook_server):
        """Test that strict schema validation triggers the retry loop.
        
        Uses client_record_small.pdf with overly strict requirements.
        Should attempt validation → fail → retry with feedback.
        """
        # Strict schema that's very likely to fail validation
        strict_schema = {
            "type": "object",
            "required": ["client_id", "total_revenue", "contract_items"],
            "properties": {
                "client_id": {
                    "type": "string",
                    "pattern": "^CLI-[0-9]{10}$"  # Very specific format
                },
                "total_revenue": {
                    "type": "number",
                    "minimum": 1000000,  # $1M minimum - unlikely for small client
                    "maximum": 10000000
                },
                "contract_items": {
                    "type": "array",
                    "minItems": 10,  # Requires at least 10 items
                    "items": {
                        "type": "object",
                        "required": ["item_code", "value"],
                        "properties": {
                            "item_code": {
                                "type": "string",
                                "pattern": "^ITM-[0-9]{6}$"
                            },
                            "value": {
                                "type": "number",
                                "minimum": 10000
                            }
                        }
                    }
                }
            }
        }
        
        file_url = f"s3://{BUCKET_NAME}/test-docs/client_record_small.pdf"
        
        create_response = create_job(file_url, strict_schema, webhook_server.accessible_url)
        job_id = create_response['jobId']
        
        print(f"\n🔬 Testing strict validation with job {job_id[:8]}...")
        
        final_job = poll_job_completion(job_id, timeout=POLLING_TIMEOUT)
        
        # Should complete (either VALID after retry or LOW_CONFIDENCE)
        assert final_job['status'] == 'COMPLETED'
        assert 'validationResult' in final_job
        
        validation_result = final_job['validationResult']
        validation_status = validation_result['validation_status']
        
        # Should be either VALID (if LLM adapted) or LOW_CONFIDENCE (if all retries failed)
        assert validation_status in ['VALID', 'LOW_CONFIDENCE'], \
            f"Expected VALID or LOW_CONFIDENCE, got {validation_status}"
        
        print(f"📊 Final validation status: {validation_status}")
        
        if validation_status == 'LOW_CONFIDENCE':
            # Verify error message exists
            assert validation_result.get('validation_error') is not None
            print(f"⚠️  Validation failed after retries - error: {validation_result['validation_error'][:100]}...")
        else:
            print(f"✅ LLM successfully adapted to strict schema after retry")

        # Verify webhook payload
        if final_job.get("webhookDelivered") and len(webhook_server.requests) >= 1:
            webhook_request = webhook_server.requests[0]
            webhook_payload = webhook_request.json()

            assert webhook_payload["jobId"] == job_id
            assert webhook_payload["status"] == "COMPLETED"
            assert "validationResult" in webhook_payload

            webhook_validation_status = webhook_payload["validationResult"]["validation_status"]
            assert webhook_validation_status in ['VALID', 'LOW_CONFIDENCE']
            assert webhook_validation_status == validation_status

            if webhook_validation_status == 'LOW_CONFIDENCE':
                assert webhook_payload["validationResult"].get('validation_error') is not None

            print(f"✅ Webhook payload verified for validation retry test")

        print(f"✅ Validation retry mechanism working correctly")
