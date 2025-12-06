"""
End-to-End Tests for OCR + LLM Document Processing Pipeline

Tests the complete workflow from job creation to result retrieval,
covering success and error scenarios.
"""

import copy
import time
from datetime import datetime

import requests
import pytest
from pytest_httpserver import HTTPServer
from .helpers import (
    API_BASE_URL,
    BUCKET_NAME,
    POLLING_TIMEOUT,
    create_job,
    get_job,
    poll_job_completion,
    get_result_from_s3,
    get_dynamodb_record,
    find_webhook_payload_by_job_id,
    VALID_INVOICE_SCHEMA,
    VALID_INVOICE_FILE_URL
)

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
