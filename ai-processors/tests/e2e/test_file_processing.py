"""
End-to-end tests for processing small and large documents.

The tests in this module are designed to be run in parallel, because
the processing time for large documents is longer than small
documents.

"""


import time
from .helpers import (
    VALID_INVOICE_FILE_URL,
    VALID_INVOICE_SCHEMA,
    POLLING_TIMEOUT,
    BUCKET_NAME,
    poll_job_completion,
    get_dynamodb_record,
    get_job,
    find_webhook_payload_by_job_id,
    create_job,
    get_result_from_s3,
    load_schema)



class TestPDFFileProcesing:
    """Test successful PDF document processing workflows."""

    def test_pdf_file_full_pipeline(self, webhook_server):
        """Test processing a small document with full schema."""

        # Create job
        create_response = create_job(
            VALID_INVOICE_FILE_URL, VALID_INVOICE_SCHEMA, webhook_server.accessible_url
            )
        assert 'jobId' in create_response
        assert create_response['status'] == 'PENDING'
        job_id = create_response['jobId']

        # Verify DynamoDB record created
        db_record = get_dynamodb_record(job_id)
        assert db_record['status'] in ['PENDING', 'RUNNING']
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
        assert final_job.get("webhookDelivered"), \
        f"webhookDelivered = {final_job['webhookDelivered']} - should be true - {job_id}"
        assert len(webhook_server.log) >= 1

        webhook_payload = find_webhook_payload_by_job_id(webhook_server, job_id)
        assert webhook_payload is not None, f"No webhook payload found for job {job_id}"

        assert webhook_payload["jobId"] == job_id
        assert webhook_payload["status"] == "COMPLETED"
        assert "resultUrl" in webhook_payload, \
            f"resultUrl = {webhook_payload['resultUrl']} - should be present - {job_id}"
        assert "confidence" in webhook_payload, \
            f"confidence = {webhook_payload['confidence']} - should be present - {job_id}"
        assert webhook_payload["resultUrl"] == final_job["resultUrl"]
        assert webhook_payload["confidence"] == final_job["confidence"], \
            f"confidence = {webhook_payload['confidence']} - should be {final_job['confidence']} - {job_id}"     
        print("✅ Webhook payload verified for small document")
        print("✅ Small document processed successfully")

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

        print("✅ XLS file processed successfully")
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

        print("✅ XLS file processed successfully")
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

        print("✅ Webhook payload verified for XLSX file")
        print(f"   Status: {webhook_payload['status']}")
        print(f"   Input Type: {webhook_payload['inputType']}")
        print(f"   LLM Tokens: {webhook_payload['llmTokenUsage']['prompt_tokens']}+{webhook_payload['llmTokenUsage']['completion_tokens']}")
        print(f"   Validation: {webhook_payload['validationResult']['validation_status']}")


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

        print("✅ JPEG file processed successfully")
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

        print("✅ Webhook payload verified for JPEG file")
        print(f"   Status: {webhook_payload['status']}")
        print(f"   Input Type: {webhook_payload['inputType']}")
        print(f"   Confidence: {webhook_payload['confidence']:.2f}%")
        print(f"   LLM Tokens: {webhook_payload['llmTokenUsage']['prompt_tokens']}+{webhook_payload['llmTokenUsage']['completion_tokens']}")
        print(f"   Validation: {webhook_payload['validationResult']['validation_status']}")
