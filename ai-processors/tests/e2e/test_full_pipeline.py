"""
End-to-End Tests for OCR + LLM Document Processing Pipeline

Tests the complete workflow from job creation to result retrieval,
covering success and error scenarios.
"""

import copy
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
AWS_REGION = os.environ.get('AWS_REGION', 'eu-central-1')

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


def poll_job_completion(job_id: str, timeout: int = POLLING_TIMEOUT, allow_failure: bool = False) -> Dict[str, Any]:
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
            if allow_failure:
                print(f"✅ Job failed as expected in {time.time() - start_time:.1f}s")
                return job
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


def find_webhook_payload_by_job_id(webhook_server: HTTPServer, job_id: str) -> Dict[str, Any]:
    """Find webhook payload for specific job ID from server logs.
    
    Iterates through all received requests to find the one matching the job_id,
    avoiding race conditions with stray requests from other tests.
    """
    for request, _ in webhook_server.log:
        try:
            payload = request.get_json()
            if payload and payload.get("jobId") == job_id:
                return payload
        except Exception:
            continue
    return None

VALID_INVOICE_SCHEMA = load_schema("invoice")
VALID_INVOICE_FILE_URL = f"s3://{BUCKET_NAME}/test-docs/sample_invoice.pdf"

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
    # Replace localhost/127.0.0.1/0.0.0.0 with host.docker.internal so Lambda (in separate container in Pro) can reach it
    accessible_url = original_url.replace("localhost", "host.docker.internal").replace("127.0.0.1", "host.docker.internal").replace("0.0.0.0", "host.docker.internal")

    # Store both URLs for testing
    httpserver.accessible_url = accessible_url
    httpserver.local_url = original_url

    return httpserver


# ==================== SUCCESS SCENARIOS ====================

class TestSuccessScenarios:
    """Test successful document processing workflows."""

    def test_total_valid_success_scenario_pdf_invoice(self, webhook_server):
        """Test processing a small document with full schema."""

        # Create job
        create_response = create_job(VALID_INVOICE_FILE_URL, VALID_INVOICE_SCHEMA, webhook_server.accessible_url)
        assert 'jobId' in create_response
        assert create_response['status'] == 'PENDING'
        job_id = create_response['jobId']

        # Verify DynamoDB record created
        db_record = get_dynamodb_record(job_id)
        assert db_record['status'] == 'PENDING'
        assert db_record['fileUrl'] == VALID_INVOICE_FILE_URL

        # Poll until completion
        final_job = poll_job_completion(job_id)

        # Verify final status
        assert final_job['status'] == 'COMPLETED'
        assert 'resultUrl' in final_job
        assert 'confidence' in final_job
        assert final_job['confidence'] > 0 and final_job['confidence'] <= 100

        # Wait for webhook delivery (runs asynchronously after job completion)
        time.sleep(5)
        final_job = get_job(job_id)

        # Verify webhook payload
        assert final_job.get("webhookDelivered"), f"webhookDelivered = {final_job['webhookDelivered']} - should be true - {job_id}"
        assert len(webhook_server.log) >= 1

        webhook_payload = find_webhook_payload_by_job_id(webhook_server, job_id)
        assert webhook_payload is not None, f"No webhook payload found for job {job_id}"

        assert webhook_payload["jobId"] == job_id
        assert webhook_payload["status"] == "COMPLETED"
        assert "resultUrl" in webhook_payload, f"resultUrl = {webhook_payload['resultUrl']} - should be present - {job_id}"
        assert "confidence" in webhook_payload, f"confidence = {webhook_payload['confidence']} - should be present - {job_id}"
        assert webhook_payload["resultUrl"] == final_job["resultUrl"]
        assert webhook_payload["confidence"] == final_job["confidence"], f"confidence = {webhook_payload['confidence']} - should be {final_job['confidence']} - {job_id}"
        
        print("✅ Webhook payload verified for small document")
        print("✅ Small document processed successfully")


class TestMetadataValidation:
    """Test metadata field validation."""

    def test_confidence_score_range_over_90(self, webhook_server):
        """Verify OCR confidence is within 0-100 range."""

        create_response = create_job(VALID_INVOICE_FILE_URL, VALID_INVOICE_SCHEMA, webhook_server.accessible_url)
        job_id = create_response['jobId']
        print(f"🔬 Testing confidence score range over 90 with job {job_id}...")
        final_job = poll_job_completion(job_id)

        confidence = final_job['confidence']
        assert 0 <= confidence <= 100, f"Confidence {confidence} out of range"
        assert confidence > 90, f"Confidence {confidence} unexpectedly low for clear text"

        # Verify webhook payload
        # Wait for webhook delivery (runs asynchronously after job completion)
        time.sleep(5)
        final_job = get_job(job_id)

        assert final_job.get("webhookDelivered"), f"webhookDelivered = {final_job['webhookDelivered']} - should be true - {job_id}"
        assert len(webhook_server.log) >= 1

        webhook_payload = find_webhook_payload_by_job_id(webhook_server, job_id)
        assert webhook_payload is not None, f"No webhook payload found for job {job_id}"

        assert webhook_payload["jobId"] == create_response['jobId']
        assert webhook_payload["status"] == "COMPLETED"
        assert "confidence" in webhook_payload
        assert webhook_payload["confidence"] == confidence, f"confidence = {webhook_payload['confidence']} - should be {confidence} - {job_id}"

        print("✅ Webhook payload verified for confidence test")
        print("✅ Confidence: {confidence:.2f}%")

    def test_timestamps_valid(self, webhook_server):
        """Verify createdAt and updatedAt are valid ISO timestamps."""
        create_response = create_job(VALID_INVOICE_FILE_URL, VALID_INVOICE_SCHEMA, webhook_server.accessible_url)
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

        create_response = create_job(VALID_INVOICE_FILE_URL, VALID_INVOICE_SCHEMA, webhook_server.accessible_url)
        job_id = create_response['jobId']
        final_job = poll_job_completion(job_id)

        result_url = final_job['resultUrl']
        assert result_url.startswith('s3://'), f"Invalid S3 URL: {result_url}"
        assert BUCKET_NAME in result_url

        # Verify file exists
        result = get_result_from_s3(result_url)
        assert isinstance(result, dict)

        # Verify webhook payload
        # Wait for webhook delivery (runs asynchronously after job completion)
        time.sleep(5)
        final_job = get_job(job_id)

        assert final_job.get("webhookDelivered"), f"webhookDelivered = {final_job['webhookDelivered']} - should be true - {job_id}"
        assert len(webhook_server.log) >= 1

        webhook_payload = find_webhook_payload_by_job_id(webhook_server, job_id)
        assert webhook_payload is not None, f"No webhook payload found for job {job_id}"

        assert webhook_payload["jobId"] == create_response['jobId']
        assert webhook_payload["status"] == "COMPLETED"
        assert "resultUrl" in webhook_payload, f"resultUrl = {webhook_payload['resultUrl']} - should be present - {job_id}"
        assert webhook_payload["resultUrl"] == result_url

        print("✅ Webhook payload verified for result URL test")
        print("✅ Result URL valid: {result_url}")


class TestSchemaChecksum:
    """Test schema checksum functionality."""

    def test_identical_schemas_have_same_checksum(self, webhook_server):
        """Verify identical schemas produce identical checksums."""
        schema = VALID_INVOICE_SCHEMA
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
        schema2 = VALID_INVOICE_SCHEMA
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




# ==================== WEBHOOK FUNCTIONALITY ====================

class TestWebhookFunctionality:
    """Test webhook callback E2E functionality."""

    def test_create_job_requires_callback_url(self):
        """Test that POST /jobs requires callbackUrl field."""
        schema = VALID_INVOICE_SCHEMA
        file_url = VALID_INVOICE_FILE_URL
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
        schema = VALID_INVOICE_SCHEMA
        file_url = VALID_INVOICE_FILE_URL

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

        callback_url = webhook_server.accessible_url

        # Create job with callbackUrl
        create_response = create_job(VALID_INVOICE_FILE_URL, VALID_INVOICE_SCHEMA, callback_url)

        job_id = create_response["jobId"]

        # Get job status
        job = get_job(job_id)

        # Verify webhook fields present in GET response
        assert "callbackUrl" in job
        assert job["callbackUrl"] == callback_url

        print("✅ Webhook fields included in job responses")
        print(f"   Mock webhook URL: {callback_url}")

    def test_webhook_fields_persisted_in_dynamodb(self, webhook_server):
        callback_url = webhook_server.accessible_url

        # Create job with callbackUrl
        create_response = create_job(VALID_INVOICE_FILE_URL, VALID_INVOICE_SCHEMA, callback_url)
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

        # Use mock webhook server URL
        callback_url = webhook_server.accessible_url

        # Create job with callbackUrl
        create_response = create_job(VALID_INVOICE_FILE_URL, VALID_INVOICE_SCHEMA, callback_url)
        job_id = create_response["jobId"]

        # Poll until completion
        poll_job_completion(job_id, timeout=600)

        # Wait for webhook delivery (runs asynchronously after job completion)
        time.sleep(5)
        final_job = get_job(job_id)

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

            # Verify webhook was actually called
            assert len(webhook_server.log) >= 1
            print(f"✅ Webhook HTTP call verified - mock server received request")

            # Verify webhook payload
            webhook_payload = find_webhook_payload_by_job_id(webhook_server, job_id)
            assert webhook_payload is not None, f"No webhook payload found for job {job_id}"

            assert webhook_payload["jobId"] == job_id
            assert webhook_payload["status"] in ["COMPLETED", "FAILED"]
            assert "timestamp" in webhook_payload

            if webhook_payload["status"] == "COMPLETED":
                assert "resultUrl" in webhook_payload
                assert "confidence" in webhook_payload
                assert isinstance(webhook_payload["confidence"], (int, float))
                assert 0 <= webhook_payload["confidence"] <= 100

                assert "ocrProcessingTimeSeconds" in webhook_payload
                assert isinstance(webhook_payload["ocrProcessingTimeSeconds"], (int, float))

                assert "llmProcessingTimeSeconds" in webhook_payload
                assert isinstance(webhook_payload["llmProcessingTimeSeconds"], (int, float))

                assert "llmTokenUsage" in webhook_payload
                assert "prompt_tokens" in webhook_payload["llmTokenUsage"]
                assert "completion_tokens" in webhook_payload["llmTokenUsage"]

                assert "docTypeValidation" in webhook_payload
                assert "valid" in webhook_payload["docTypeValidation"]
                assert "title_found" in webhook_payload["docTypeValidation"]

                assert "validationResult" in webhook_payload
                assert "validation_status" in webhook_payload["validationResult"]

                print(f"   ✅ Webhook COMPLETED payload validated: all required fields present")
                print(f"      confidence={webhook_payload['confidence']:.2f}%")
                print(f"      ocrTime={webhook_payload['ocrProcessingTimeSeconds']:.2f}s")
                print(f"      llmTime={webhook_payload['llmProcessingTimeSeconds']:.2f}s")
                print(f"      tokens={webhook_payload['llmTokenUsage']['prompt_tokens']}+{webhook_payload['llmTokenUsage']['completion_tokens']}")

            elif webhook_payload["status"] == "FAILED":
                assert "errorMessage" in webhook_payload
                assert isinstance(webhook_payload["errorMessage"], str)
                assert len(webhook_payload["errorMessage"]) > 0

                print(f"   ✅ Webhook FAILED payload validated: errorMessage present")
                print(f"      error={webhook_payload['errorMessage']}")

        # Verify in DynamoDB as well
        db_record = get_dynamodb_record(job_id)
        assert "callbackUrl" in db_record
        assert "webhookDelivered" in db_record

    def test_create_job_with_valid_callback_succeeds(self, webhook_server):
        """Test that job creation with valid callbackUrl succeeds."""

        # Use mock webhook server URL
        callback_url = webhook_server.accessible_url

        # Create job
        create_response = create_job(VALID_INVOICE_FILE_URL, VALID_INVOICE_SCHEMA, callback_url)


        # Verify success
        assert create_response["status"] == "PENDING"
        assert "jobId" in create_response

        print(f"✅ Job created successfully with callbackUrl")
        print(f"   Job ID: {create_response['jobId']}")
        print(f"   Callback URL: {callback_url}")

    def test_webhook_payload_structure_on_failure(self, webhook_server):
        """Test webhook payload structure when job fails."""
        schema = VALID_INVOICE_SCHEMA
        non_existent_file = f"s3://{BUCKET_NAME}/non-existent-file-xyz123.pdf"

        callback_url = webhook_server.accessible_url

        create_response = create_job(non_existent_file, schema, callback_url)
        job_id = create_response["jobId"]

        final_job = poll_job_completion(job_id, timeout=120, allow_failure=True)

        assert final_job["status"] == "FAILED"
        assert "errorMessage" in final_job

        # Wait for webhook delivery (runs asynchronously after job completion)
        time.sleep(5)
        final_job = get_job(job_id)

        assert final_job.get("webhookDelivered"), "Webhook should have been delivered for FAILED job"
        assert len(webhook_server.log) >= 1, "Webhook server should have received at least one request"

        webhook_payload = find_webhook_payload_by_job_id(webhook_server, job_id)
        assert webhook_payload is not None, f"No webhook payload found for job {job_id}"

        assert webhook_payload["jobId"] == job_id, f"jobId = {webhook_payload['jobId']} - should be {job_id} - {job_id}"
        assert webhook_payload["status"] == "FAILED"
        assert "timestamp" in webhook_payload
        assert "errorMessage" in webhook_payload, f"errorMessage = {webhook_payload['errorMessage']} - should be present - {job_id}"
        assert isinstance(webhook_payload["errorMessage"], str), f"errorMessage = {webhook_payload['errorMessage']} - should be a string - {job_id}"
        assert len(webhook_payload["errorMessage"]) > 0, f"errorMessage = {webhook_payload['errorMessage']} - should be longer than 0 - {job_id}"

        assert "resultUrl" not in webhook_payload, f"resultUrl = {webhook_payload['resultUrl']} - should not be present - {job_id}"
        assert "confidence" not in webhook_payload, f"confidence = {webhook_payload['confidence']} - should not be present - {job_id}"
        assert "ocrProcessingTimeSeconds" not in webhook_payload, f"ocrProcessingTimeSeconds = {webhook_payload['ocrProcessingTimeSeconds']} - should not be present - {job_id}"
        assert "llmProcessingTimeSeconds" not in webhook_payload, f"llmProcessingTimeSeconds = {webhook_payload['llmProcessingTimeSeconds']} - should not be present - {job_id}"
        assert "llmTokenUsage" not in webhook_payload, f"llmTokenUsage = {webhook_payload['llmTokenUsage']} - should not be present - {job_id}"
        assert "validationResult" not in webhook_payload, f"validationResult = {webhook_payload['validationResult']} - should not be present - {job_id}"
        assert "docTypeValidation" not in webhook_payload, f"docTypeValidation = {webhook_payload['docTypeValidation']} - should not be present - {job_id}"

        print("Webhook FAILED payload validated: correct structure")
        print(f"   jobId={job_id}")
        print(f"   errorMessage={webhook_payload['errorMessage']}")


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
        schema = copy.deepcopy(VALID_INVOICE_SCHEMA)
        schema['title'] = "Flight Ticket"  # Wrong title 


        # Create job
        create_response = create_job(VALID_INVOICE_FILE_URL, schema, webhook_server.accessible_url)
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
        assert 'Flight Ticket' in doc_type_validation['reason']

        # Should still have result (processing continued)
        assert 'resultUrl' in final_job
        assert 'confidence' in final_job

        # Wait for webhook delivery (runs asynchronously after job completion)
        time.sleep(5)
        final_job = get_job(job_id)

        webhook_delivered = final_job.get("webhookDelivered")
        assert webhook_delivered, f"webhookDelivered = {webhook_delivered} - should be true  - {job_id}"
        assert len(webhook_server.log) >= 1, f"webhook_server.log = {webhook_server.log} - should be at least 1 - {job_id}"

        webhook_payload = find_webhook_payload_by_job_id(webhook_server, job_id)
        assert webhook_payload is not None, f"No webhook payload found for job {job_id}"

        assert webhook_payload["jobId"] == job_id
        assert webhook_payload["status"] == "COMPLETED"
        assert "resultUrl" in webhook_payload
        assert "confidence" in webhook_payload
        assert "docTypeValidation" in webhook_payload

        # Verify docTypeValidation in webhook matches job response
        webhook_doc_type = webhook_payload["docTypeValidation"]
        assert webhook_doc_type == doc_type_validation

        print("✅ Webhook payload verified for doc type validation failure test")
        print(f"✅ Job completed despite doc type validation failure")
        print(f"   Status: {final_job['status']}")
        print(f"   Doc Type Valid: {doc_type_validation['valid']}")
        print(f"   Reason: {doc_type_validation['reason']}")

    def test_doc_type_validation_in_webhook_payload(self, webhook_server):
        """Test that webhook payload includes docTypeValidation field.

        Webhook consumers need docTypeValidation to understand whether the
        user uploaded the correct document type.
        """
        schema = copy.deepcopy(VALID_INVOICE_SCHEMA)
        schema['title'] = "Flight Ticket"  # Wrong title 


        # Create job
        create_response = create_job(VALID_INVOICE_FILE_URL, schema, webhook_server.accessible_url)
        job_id = create_response['jobId']

        print(f"\n🔬 Testing webhook payload with job {job_id[:8]}...")

        final_job = poll_job_completion(job_id, timeout=POLLING_TIMEOUT)

        # Check if webhook was actually delivered
        # Wait for webhook delivery (runs asynchronously after job completion)
        time.sleep(5)
        final_job = get_job(job_id)
        webhook_delivered = final_job.get("webhookDelivered")
        assert webhook_delivered, f"webhookDelivered = {webhook_delivered} - should be true  - {job_id}"
        assert len(webhook_server.log) >= 1, f"webhook_server.log = {webhook_server.log} - should be at least 1 - {job_id}"

        webhook_payload = find_webhook_payload_by_job_id(webhook_server, job_id)
        assert webhook_payload is not None, f"No webhook payload found for job {job_id}"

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

    def test_doc_type_validation_persisted_in_dynamodb_in_camel_case(self, webhook_server):
        """Test that docTypeValidation is persisted in DynamoDB in CamelCase.
        """
        schema = copy.deepcopy(VALID_INVOICE_SCHEMA)
        schema['title'] = "Flight Ticket"  # Wrong title 


        # Create job
        create_response = create_job(VALID_INVOICE_FILE_URL, schema, webhook_server.accessible_url)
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
        assert 'Flight Ticket' in doc_type['reason']

        print("✅ docTypeValidation persisted in DynamoDB")
        print("   Field name: docTypeValidation (camelCase)")
        print("   Valid: {doc_type['valid']}")
        print("   Reason: {doc_type['reason']}")

    def test_doc_type_validation_success_includes_valid_field(self, webhook_server):
        """Test that successful doc type validation includes docTypeValidation with valid=True.

        When doc type validation succeeds, the field should be present with valid=True.
        """
        

        create_response = create_job(VALID_INVOICE_FILE_URL, VALID_INVOICE_SCHEMA, webhook_server.accessible_url)
        job_id = create_response['jobId']

        print(f"\n🔬 Testing successful doc type validation with job {job_id[:8]}...")

        final_job = poll_job_completion(job_id, timeout=POLLING_TIMEOUT)

        # Should complete successfully
        assert final_job['status'] == 'COMPLETED'

        # Verify docTypeValidation is present and valid
        assert 'docTypeValidation' in final_job, f"docTypeValidation = {final_job['docTypeValidation']} - should be present - {job_id}"
        assert final_job['docTypeValidation']['valid'] is True, f"docTypeValidation.valid = {final_job['docTypeValidation']['valid']} - should be True - {job_id}"
        print("✅ Doc type validation passed")

        # Verify webhook payload
        # Wait for webhook delivery (runs asynchronously after job completion)
        time.sleep(5)
        final_job = get_job(job_id)

        assert final_job.get("webhookDelivered")
        assert len(webhook_server.log) >= 1

        webhook_payload = find_webhook_payload_by_job_id(webhook_server, job_id)
        assert webhook_payload is not None, f"No webhook payload found for job {job_id}"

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

        print("✅ Webhook payload verified for doc type validation success test")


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
        # Wait for webhook delivery (runs asynchronously after job completion)
        time.sleep(5)
        final_job = get_job(job_id)

        assert final_job.get("webhookDelivered")
        assert len(webhook_server.log) >= 1

        webhook_payload = find_webhook_payload_by_job_id(webhook_server, job_id)
        assert webhook_payload is not None, f"No webhook payload found for job {job_id}"

        assert webhook_payload["jobId"] == job_id
        assert webhook_payload["status"] == "COMPLETED"
        assert "validationResult" in webhook_payload
        assert webhook_payload["validationResult"]["validation_status"] == "LOW_CONFIDENCE"
        assert webhook_payload["validationResult"]["validation_error"] is not None

        print(f"✅ Webhook payload verified for LOW_CONFIDENCE test")
        print(f"✅ LOW_CONFIDENCE correctly returned after validation failures")


# ==================== XLS FILE TYPE SCENARIOS ====================

class TestXLSFileProcessing:
    """Test XLS file processing end-to-end."""

    def test_xls_file_full_pipeline(self, webhook_server):
        """Test complete XLS processing pipeline from upload to webhook delivery.

        Validates:
        1. FileTypeDetection detects XLS format
        2. Xls2MarkdownTask converts to markdown
        3. LLMTask extracts structured data using MPD schema
        4. ValidationTask validates extraction
        5. PersistenceTask saves to DynamoDB with inputType=XLS
        6. WebhookTask delivers with correct XLS structure (no OCR fields)
        """
        # Load MPD schema for XLS processing
        schema = load_schema("mpd_schema_v2")
        file_url = f"s3://{BUCKET_NAME}/test-docs/QR_019_MPD_Jazz_26_Aug_2025.xls"

        # Create job
        create_response = create_job(file_url, schema, webhook_server.accessible_url)
        assert 'jobId' in create_response
        assert create_response['status'] == 'PENDING'
        job_id = create_response['jobId']

        print(f"\n📊 Testing XLS processing pipeline with job {job_id[:8]}...")

        # Verify DynamoDB record created
        db_record = get_dynamodb_record(job_id)
        assert db_record['fileUrl'] == file_url

        # Poll until completion
        final_job = poll_job_completion(job_id, timeout=POLLING_TIMEOUT)

        # Verify final status
        assert final_job['status'] == 'COMPLETED'
        assert 'resultUrl' in final_job
        assert 'inputType' in final_job
        assert final_job['inputType'] == 'XLS'

        # XLS files should NOT have OCR fields
        assert 'confidence' not in final_job or final_job.get('confidence') is None
        assert 'ocrProcessingTimeSeconds' not in final_job or final_job.get('ocrProcessingTimeSeconds') is None

        # Should have LLM processing fields
        assert 'llmProcessingTimeSeconds' in final_job
        assert final_job['llmProcessingTimeSeconds'] > 0

        # Retrieve and validate result structure
        result = get_result_from_s3(final_job['resultUrl'])
        assert isinstance(result, dict)
        assert 'products' in result  # MPD schema has products array

        print(f"✅ XLS file processed successfully")
        print(f"   Input Type: {final_job['inputType']}")
        print(f"   LLM Time: {final_job['llmProcessingTimeSeconds']:.2f}s")
        print(f"   Products extracted: {len(result.get('products', []))}")

        # Wait for webhook delivery
        time.sleep(5)
        final_job = get_job(job_id)

        # Verify webhook was delivered
        assert final_job.get("webhookDelivered")
        assert len(webhook_server.log) >= 1

        webhook_payload = find_webhook_payload_by_job_id(webhook_server, job_id)
        assert webhook_payload is not None, f"No webhook payload found for job {job_id}"

        # Verify webhook payload structure for XLS
        assert webhook_payload["jobId"] == job_id
        assert webhook_payload["status"] == "COMPLETED"
        assert webhook_payload["inputType"] == "XLS"
        assert "resultUrl" in webhook_payload
        assert "timestamp" in webhook_payload

        # XLS webhook should NOT include OCR fields
        assert "confidence" not in webhook_payload or webhook_payload.get("confidence") is None
        assert "ocrProcessingTimeSeconds" not in webhook_payload or webhook_payload.get("ocrProcessingTimeSeconds") is None
        assert "docTypeValidation" not in webhook_payload  # Only for PDFs

        # Should include LLM fields
        assert "llmProcessingTimeSeconds" in webhook_payload
        assert "llmTokenUsage" in webhook_payload
        assert "validationResult" in webhook_payload

        assert webhook_payload["llmTokenUsage"]["prompt_tokens"] > 0
        assert webhook_payload["llmTokenUsage"]["completion_tokens"] > 0

        print("✅ Webhook payload verified for XLS file")
        print(f"   Status: {webhook_payload['status']}")
        print(f"   Input Type: {webhook_payload['inputType']}")
        print(f"   LLM Tokens: {webhook_payload['llmTokenUsage']['prompt_tokens']}+{webhook_payload['llmTokenUsage']['completion_tokens']}")
        print(f"   Validation: {webhook_payload['validationResult']['validation_status']}")

    def test_xlsx_file_full_pipeline(self, webhook_server):
        """Test XLSX file processing (similar to XLS but different format)."""
        # Load MPD schema for XLS processing
        schema = load_schema("mpd_schema_v2")
        file_url = f"s3://{BUCKET_NAME}/test-docs/XLSX_QR_019_MPD_Jazz_26_Aug_2025.xlsx"

        # Create job
        create_response = create_job(file_url, schema, webhook_server.accessible_url)
        assert 'jobId' in create_response
        assert create_response['status'] == 'PENDING'
        job_id = create_response['jobId']

        print(f"\n📊 Testing XLSX processing pipeline with job {job_id[:8]}...")

        # Verify DynamoDB record created
        db_record = get_dynamodb_record(job_id)
        assert db_record['fileUrl'] == file_url

        # Poll until completion
        final_job = poll_job_completion(job_id, timeout=POLLING_TIMEOUT)

        # Verify final status
        assert final_job['status'] == 'COMPLETED'
        assert 'resultUrl' in final_job
        assert 'inputType' in final_job
        assert final_job['inputType'] == 'XLSX'

        # XLS files should NOT have OCR fields
        assert 'confidence' not in final_job or final_job.get('confidence') is None
        assert 'ocrProcessingTimeSeconds' not in final_job or final_job.get('ocrProcessingTimeSeconds') is None

        # Should have LLM processing fields
        assert 'llmProcessingTimeSeconds' in final_job
        assert final_job['llmProcessingTimeSeconds'] > 0

        # Retrieve and validate result structure
        result = get_result_from_s3(final_job['resultUrl'])
        assert isinstance(result, dict)
        assert 'products' in result  # MPD schema has products array

        print(f"✅ XLS file processed successfully")
        print(f"   Input Type: {final_job['inputType']}")
        print(f"   LLM Time: {final_job['llmProcessingTimeSeconds']:.2f}s")
        print(f"   Products extracted: {len(result.get('products', []))}")

        # Wait for webhook delivery
        time.sleep(5)
        final_job = get_job(job_id)

        # Verify webhook was delivered
        assert final_job.get("webhookDelivered")
        assert len(webhook_server.log) >= 1

        webhook_payload = find_webhook_payload_by_job_id(webhook_server, job_id)
        assert webhook_payload is not None, f"No webhook payload found for job {job_id}"

        # Verify webhook payload structure for XLS
        assert webhook_payload["jobId"] == job_id
        assert webhook_payload["status"] == "COMPLETED"
        assert webhook_payload["inputType"] == "XLSX"
        assert "resultUrl" in webhook_payload
        assert "timestamp" in webhook_payload

        # XLS webhook should NOT include OCR fields
        assert "confidence" not in webhook_payload or webhook_payload.get("confidence") is None
        assert "ocrProcessingTimeSeconds" not in webhook_payload or webhook_payload.get("ocrProcessingTimeSeconds") is None
        assert "docTypeValidation" not in webhook_payload  # Only for PDFs

        # Should include LLM fields
        assert "llmProcessingTimeSeconds" in webhook_payload
        assert "llmTokenUsage" in webhook_payload
        assert "validationResult" in webhook_payload

        assert webhook_payload["llmTokenUsage"]["prompt_tokens"] > 0
        assert webhook_payload["llmTokenUsage"]["completion_tokens"] > 0

        print(f"✅ Webhook payload verified for XLSX file")
        print(f"   Status: {webhook_payload['status']}")
        print(f"   Input Type: {webhook_payload['inputType']}")
        print(f"   LLM Tokens: {webhook_payload['llmTokenUsage']['prompt_tokens']}+{webhook_payload['llmTokenUsage']['completion_tokens']}")
        print(f"   Validation: {webhook_payload['validationResult']['validation_status']}")


# ==================== JPEG FILE TYPE SCENARIOS ====================

class TestJPEGFileProcessing:
    """Test JPEG image processing end-to-end."""

    def test_jpeg_file_full_pipeline(self, webhook_server):
        """Test complete JPEG processing pipeline from upload to webhook delivery.

        Validates:
        1. FileTypeDetection detects JPEG format
        2. OCR extracts text from image
        3. LLMTask extracts structured data using checklist schema
        4. ValidationTask validates extraction
        5. PersistenceTask saves to DynamoDB with inputType=JPEG
        6. WebhookTask delivers with correct JPEG structure (includes OCR fields)
        """
        schema = load_schema("checklist_schema")
        file_url = f"s3://{BUCKET_NAME}/test-docs/KCC_bottle_front.jpeg"

        create_response = create_job(file_url, schema, webhook_server.accessible_url)
        assert 'jobId' in create_response
        assert create_response['status'] == 'PENDING'
        job_id = create_response['jobId']

        print(f"\n📷 Testing JPEG processing pipeline with job {job_id[:8]}...")

        db_record = get_dynamodb_record(job_id)
        assert db_record['fileUrl'] == file_url

        final_job = poll_job_completion(job_id, timeout=POLLING_TIMEOUT)

        assert final_job['status'] == 'COMPLETED'
        assert 'resultUrl' in final_job
        assert 'inputType' in final_job
        assert final_job['inputType'] == 'JPEG'

        assert 'confidence' in final_job
        assert final_job['confidence'] > 0

        assert 'ocrProcessingTimeSeconds' in final_job
        assert final_job['ocrProcessingTimeSeconds'] > 0

        assert 'llmProcessingTimeSeconds' in final_job
        assert final_job['llmProcessingTimeSeconds'] > 0

        result = get_result_from_s3(final_job['resultUrl'])
        assert isinstance(result, dict)

        print(f"✅ JPEG file processed successfully")
        print(f"   Input Type: {final_job['inputType']}")
        print(f"   OCR Confidence: {final_job['confidence']:.2f}%")
        print(f"   OCR Time: {final_job['ocrProcessingTimeSeconds']:.2f}s")
        print(f"   LLM Time: {final_job['llmProcessingTimeSeconds']:.2f}s")

        time.sleep(5)
        final_job = get_job(job_id)

        assert final_job.get("webhookDelivered")
        assert len(webhook_server.log) >= 1

        webhook_payload = find_webhook_payload_by_job_id(webhook_server, job_id)
        assert webhook_payload is not None, f"No webhook payload found for job {job_id}"

        assert webhook_payload["jobId"] == job_id
        assert webhook_payload["status"] == "COMPLETED"
        assert webhook_payload["inputType"] == "JPEG"
        assert "resultUrl" in webhook_payload
        assert "timestamp" in webhook_payload

        assert "confidence" in webhook_payload
        assert webhook_payload["confidence"] > 0

        assert "ocrProcessingTimeSeconds" in webhook_payload
        assert webhook_payload["ocrProcessingTimeSeconds"] > 0

        assert "llmProcessingTimeSeconds" in webhook_payload
        assert "llmTokenUsage" in webhook_payload
        assert "validationResult" in webhook_payload

        assert webhook_payload["llmTokenUsage"]["prompt_tokens"] > 0
        assert webhook_payload["llmTokenUsage"]["completion_tokens"] > 0

        print(f"✅ Webhook payload verified for JPEG file")
        print(f"   Status: {webhook_payload['status']}")
        print(f"   Input Type: {webhook_payload['inputType']}")
        print(f"   Confidence: {webhook_payload['confidence']:.2f}%")
        print(f"   LLM Tokens: {webhook_payload['llmTokenUsage']['prompt_tokens']}+{webhook_payload['llmTokenUsage']['completion_tokens']}")
        print(f"   Validation: {webhook_payload['validationResult']['validation_status']}")


# ==================== CONSOLIDATION JOB SCENARIOS ====================

class TestConsolidationJobProcessing:
    """Test consolidation job processing end-to-end."""

    def test_consolidation_job_full_pipeline(self, webhook_server):
        """Test complete consolidation job pipeline from creation to webhook delivery.

        Validates:
        1. POST /consolidation-jobs creates job and returns 202
        2. Step Functions execution starts with CONSOLIDATION state machine
        3. LLM consolidates multiple documents into single result
        4. Validation validates consolidated output against schema
        5. Persistence saves to DynamoDB with inputType=CONSOLIDATION
        6. Webhook delivers with correct CONSOLIDATION structure
        """
        consolidation_schema = load_schema("consolidation_schema")
        schema = consolidation_schema["schema"]
        file_url = f"s3://{BUCKET_NAME}/test-docs/documents.json"
        callback_url = webhook_server.accessible_url

        payload = {
            "fileUrl": file_url,
            "schema": schema,
            "callbackUrl": callback_url
        }

        response = requests.post(
            f"{API_BASE_URL}/consolidation-jobs",
            json=payload,
            headers={"Content-Type": "application/json"}
        )

        assert response.status_code == 202, f"Expected 202, got {response.status_code}: {response.text}"
        create_response = response.json()

        assert 'jobId' in create_response
        assert create_response['status'] == 'PENDING'
        job_id = create_response['jobId']

        print(f"\n🔗 Testing consolidation job pipeline with job {job_id[:8]}...")

        db_record = get_dynamodb_record(job_id)
        assert db_record['status'] == 'PENDING'
        assert db_record['fileUrl'] == file_url

        final_job = poll_job_completion(job_id, timeout=POLLING_TIMEOUT)

        assert final_job['status'] == 'COMPLETED'
        assert 'resultUrl' in final_job
        assert 'inputType' in final_job
        assert final_job['inputType'] == 'CONSOLIDATION'

        assert 'confidence' not in final_job or final_job.get('confidence') is None
        assert 'ocrProcessingTimeSeconds' not in final_job or final_job.get('ocrProcessingTimeSeconds') is None
        assert 'docTypeValidation' not in final_job

        assert 'llmProcessingTimeSeconds' in final_job
        assert final_job['llmProcessingTimeSeconds'] > 0

        result = get_result_from_s3(final_job['resultUrl'])
        assert isinstance(result, dict)

        print(f"✅ Consolidation job processed successfully")
        print(f"   Input Type: {final_job['inputType']}")
        print(f"   LLM Time: {final_job['llmProcessingTimeSeconds']:.2f}s")

        time.sleep(5)
        final_job = get_job(job_id)

        assert final_job.get("webhookDelivered")
        assert len(webhook_server.log) >= 1

        webhook_payload = find_webhook_payload_by_job_id(webhook_server, job_id)
        assert webhook_payload is not None, f"No webhook payload found for job {job_id}"

        assert webhook_payload["jobId"] == job_id
        assert webhook_payload["status"] == "COMPLETED"
        assert webhook_payload["inputType"] == "CONSOLIDATION"
        assert "resultUrl" in webhook_payload
        assert "timestamp" in webhook_payload

        assert "confidence" not in webhook_payload or webhook_payload.get("confidence") is None
        assert "ocrProcessingTimeSeconds" not in webhook_payload or webhook_payload.get("ocrProcessingTimeSeconds") is None
        assert "docTypeValidation" not in webhook_payload

        assert "llmProcessingTimeSeconds" in webhook_payload
        assert "llmTokenUsage" in webhook_payload
        assert "validationResult" in webhook_payload

        assert webhook_payload["llmTokenUsage"]["prompt_tokens"] > 0
        assert webhook_payload["llmTokenUsage"]["completion_tokens"] > 0

        print(f"✅ Webhook payload verified for consolidation job")
        print(f"   Status: {webhook_payload['status']}")
        print(f"   Input Type: {webhook_payload['inputType']}")
        print(f"   LLM Tokens: {webhook_payload['llmTokenUsage']['prompt_tokens']}+{webhook_payload['llmTokenUsage']['completion_tokens']}")
        print(f"   Validation: {webhook_payload['validationResult']['validation_status']}")
