"""
End to end testing for LLM Validation
"""
import time
from .helpers import (
    BUCKET_NAME,
    POLLING_TIMEOUT,
    create_job,
    poll_job_completion,
    get_job,
    find_webhook_payload_by_job_id,
)

class TestLLMValidationFailureScenarios:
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
            "required": [
                "flight_number", "departure_airport", "arrival_airport", "passenger_count"
                ],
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

        print("✅ Webhook payload verified for LOW_CONFIDENCE test")
        print("✅ LOW_CONFIDENCE correctly returned after validation failures")
