"""
End-to-end tests for document type validation.
"""

import copy
import time

from .helpers import (
    VALID_INVOICE_FILE_URL,
    VALID_INVOICE_SCHEMA,
    POLLING_TIMEOUT,
    create_job,
    poll_job_completion,
    get_job,
    find_webhook_payload_by_job_id,
    get_dynamodb_record
)


class TestDocumentTypeValidation:
    """
    Test document type validation with new business rule: doc type failure continues processing.
    """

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
        assert webhook_delivered, \
            f"webhookDelivered = {webhook_delivered} - should be true  - {job_id}"
        assert len(webhook_server.log) >= 1, \
            f"webhook_server.log = {webhook_server.log} - should be at least 1 - {job_id}"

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
        print("✅ Job completed despite doc type validation failure")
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
        assert webhook_delivered, \
            f"webhookDelivered = {webhook_delivered} - should be true  - {job_id}"
        assert len(webhook_server.log) >= 1, \
            f"webhook_server.log = {webhook_server.log} - should be at least 1 - {job_id}"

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

        # Verify docTypeValidation field exists (camelCase in DB due to DynamoDBService conversion)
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

        create_response = create_job(
            VALID_INVOICE_FILE_URL, VALID_INVOICE_SCHEMA, webhook_server.accessible_url
            )
        job_id = create_response['jobId']

        print(f"\n🔬 Testing successful doc type validation with job {job_id[:8]}...")

        final_job = poll_job_completion(job_id, timeout=POLLING_TIMEOUT)

        # Should complete successfully
        assert final_job['status'] == 'COMPLETED'

        # Verify docTypeValidation is present and valid
        assert 'docTypeValidation' in final_job, \
            f"docTypeValidation = {final_job['docTypeValidation']} - should be present - {job_id}"
        assert final_job['docTypeValidation']['valid'] is True, \
            f"docTypeValidation.valid = {final_job['docTypeValidation']['valid']} - should be True - {job_id}"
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

