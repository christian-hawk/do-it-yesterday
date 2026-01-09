"""
End-to-end tests for metadata validation.
"""

import time
from datetime import datetime

from .helpers import (
    VALID_INVOICE_FILE_URL,
    VALID_INVOICE_SCHEMA,
    BUCKET_NAME,
    poll_job_completion,
    create_job,
    find_webhook_payload_by_job_id,
    get_dynamodb_record,
    get_job,
    get_result_from_s3
)

class TestMetadataValidation:
    """Test metadata field validation."""

    def test_confidence_score_range_over_90(self, webhook_server):
        """Verify OCR confidence is within 0-100 range."""

        create_response = create_job(
            VALID_INVOICE_FILE_URL, VALID_INVOICE_SCHEMA, webhook_server.accessible_url
            )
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

        assert final_job.get("webhookDelivered"), \
            f"webhookDelivered = {final_job['webhookDelivered']} - should be true - {job_id}"
        assert len(webhook_server.log) >= 1

        webhook_payload = find_webhook_payload_by_job_id(webhook_server, job_id)
        assert webhook_payload is not None, f"No webhook payload found for job {job_id}"

        assert webhook_payload["jobId"] == create_response['jobId']
        assert webhook_payload["status"] == "COMPLETED"
        assert "confidence" in webhook_payload
        assert webhook_payload["confidence"] == confidence, \
            f"confidence = {webhook_payload['confidence']} - should be {confidence} - {job_id}"

        print("✅ Webhook payload verified for confidence test")
        print("✅ Confidence: {confidence:.2f}%")

    def test_timestamps_valid(self, webhook_server):
        """Verify createdAt and updatedAt are valid ISO timestamps."""
        create_response = create_job(
            VALID_INVOICE_FILE_URL, VALID_INVOICE_SCHEMA, webhook_server.accessible_url
            )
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

        create_response = create_job(
            VALID_INVOICE_FILE_URL, VALID_INVOICE_SCHEMA, webhook_server.accessible_url
            )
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

        assert final_job.get("webhookDelivered"), \
            f"webhookDelivered = {final_job['webhookDelivered']} - should be true - {job_id}"
        assert len(webhook_server.log) >= 1

        webhook_payload = find_webhook_payload_by_job_id(webhook_server, job_id)
        assert webhook_payload is not None, f"No webhook payload found for job {job_id}"

        assert webhook_payload["jobId"] == create_response['jobId']
        assert webhook_payload["status"] == "COMPLETED"
        assert "resultUrl" in webhook_payload, \
            f"resultUrl = {webhook_payload['resultUrl']} - should be present - {job_id}"
        assert webhook_payload["resultUrl"] == result_url

        print("✅ Webhook payload verified for result URL test")
        print("✅ Result URL valid: {result_url}")
