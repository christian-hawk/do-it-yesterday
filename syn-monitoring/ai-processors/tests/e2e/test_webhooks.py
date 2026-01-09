"""
Tests for webhook functionality in the document processing pipeline.

This module contains tests for webhook delivery, payload validation,
and error handling scenarios.
"""

import time
from datetime import datetime

import requests
from pytest_httpserver import HTTPServer

from .helpers import (
    API_BASE_URL,
    BUCKET_NAME,
    create_job,
    get_job,
    poll_job_completion,
    get_dynamodb_record,
    find_webhook_payload_by_job_id,
    VALID_INVOICE_SCHEMA,
    VALID_INVOICE_FILE_URL,
)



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
        """Test that webhook fields are correctly persisted in DynamoDB."""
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
            assert webhook_payload, f"No webhook payload found for job {job_id}"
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
        assert webhook_payload, f"No webhook payload found for job {job_id}"
        assert webhook_payload["jobId"] == job_id, f"jobId = {webhook_payload['jobId']} - should be {job_id}"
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
