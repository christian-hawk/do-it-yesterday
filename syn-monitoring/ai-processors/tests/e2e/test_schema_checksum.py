import time

from .helpers import (
    VALID_INVOICE_SCHEMA,
    BUCKET_NAME,
    create_job,
    load_schema,
    get_dynamodb_record,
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

        print("✅ Different schemas have different checksums")
        print(f"   Schema 1: {record1['schemaChecksum'][:8]}...")
        print(f"   Schema 2: {record2['schemaChecksum'][:8]}...")
