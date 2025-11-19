import io
import json
import os
import uuid
import zipfile

import boto3
import pytest

FUNCTION_NAME = "file-type-detection-task"
LOCALSTACK_ENDPOINT = os.getenv("AWS_ENDPOINT_URL")
BUCKET_NAME = os.getenv("BUCKET_NAME")
TABLE_NAME = os.getenv("JOBS_TABLE_NAME")


@pytest.fixture
def lambda_client():
    """Lambda client pointing to LocalStack."""
    return boto3.client('lambda', endpoint_url=LOCALSTACK_ENDPOINT)


@pytest.fixture
def s3_client():
    """S3 client pointing to LocalStack."""
    return boto3.client('s3', endpoint_url=LOCALSTACK_ENDPOINT)


@pytest.fixture
def dynamodb_table():
    """DynamoDB JobsTable resource pointing to LocalStack."""
    dynamodb = boto3.resource('dynamodb', endpoint_url=LOCALSTACK_ENDPOINT)
    return dynamodb.Table(TABLE_NAME)


@pytest.fixture
def test_job_id():
    """Generate unique test job ID."""
    return f"test-filetype-{uuid.uuid4().hex[:8]}"


class TestFileTypeDetectionSuccess:
    """Test successful file type detection for supported formats."""

    @pytest.mark.integration
    def test_file_type_detection_task_detects_pdf(self, lambda_client, s3_client, dynamodb_table, test_job_id):
        """file_type_detection_task must detect PDF and update DynamoDB."""
        # Upload PDF to S3
        pdf_content = b'%PDF-1.4\n%Test PDF content'
        s3_key = f'test-docs/{test_job_id}.pdf'
        s3_client.put_object(
            Bucket=BUCKET_NAME,
            Key=s3_key,
            Body=pdf_content,
            ContentType='application/pdf'
        )
        
        # Create initial job record
        dynamodb_table.put_item(Item={
            'jobId': test_job_id,
            'status': 'PENDING',
            'fileUrl': f's3://{BUCKET_NAME}/{s3_key}',
            'callbackUrl': 'https://example.com/webhook',
            'schemaChecksum': 'sha256:test',
            'createdAt': '2025-01-01T00:00:00Z',
            'updatedAt': '2025-01-01T00:00:00Z'
        })
        
        # Invoke Lambda
        event = {
            'jobId': test_job_id,
            'fileUrl': f's3://{BUCKET_NAME}/{s3_key}'
        }
        
        response = lambda_client.invoke(
            FunctionName=FUNCTION_NAME,
            InvocationType='RequestResponse',
            Payload=json.dumps(event)
        )
        
        # Verify Lambda response
        payload = json.loads(response['Payload'].read())
        assert payload == {'inputType': 'PDF'}
        
        # Verify DynamoDB was updated
        item = dynamodb_table.get_item(Key={'jobId': test_job_id})['Item']
        assert item['inputType'] == 'PDF'
        assert item['status'] == 'RUNNING'

    @pytest.mark.integration
    def test_file_type_detection_task_detects_xls(self, lambda_client, s3_client, dynamodb_table, test_job_id):
        """file_type_detection_task must detect XLS and update DynamoDB."""
        # Upload XLS to S3 (OLE header)
        xls_content = b'\xD0\xCF\x11\xE0\x00\x00\x00\x00' + b'\x00' * 100
        s3_key = f'test-docs/{test_job_id}.xls'
        s3_client.put_object(
            Bucket=BUCKET_NAME,
            Key=s3_key,
            Body=xls_content,
            ContentType='application/vnd.ms-excel'
        )
        
        # Create initial job record
        dynamodb_table.put_item(Item={
            'jobId': test_job_id,
            'status': 'PENDING',
            'fileUrl': f's3://{BUCKET_NAME}/{s3_key}',
            'callbackUrl': 'https://example.com/webhook',
            'schemaChecksum': 'sha256:test',
            'createdAt': '2025-01-01T00:00:00Z',
            'updatedAt': '2025-01-01T00:00:00Z'
        })
        
        # Invoke Lambda
        event = {
            'jobId': test_job_id,
            'fileUrl': f's3://{BUCKET_NAME}/{s3_key}'
        }
        
        response = lambda_client.invoke(
            FunctionName=FUNCTION_NAME,
            InvocationType='RequestResponse',
            Payload=json.dumps(event)
        )
        
        # Verify Lambda response
        payload = json.loads(response['Payload'].read())
        assert payload == {'inputType': 'XLS'}
        
        # Verify DynamoDB was updated
        item = dynamodb_table.get_item(Key={'jobId': test_job_id})['Item']
        assert item['inputType'] == 'XLS'
        assert item['status'] == 'RUNNING'

    @pytest.mark.integration
    def test_file_type_detection_task_detects_xlsx(self, lambda_client, s3_client, dynamodb_table, test_job_id):
        """file_type_detection_task must detect XLSX and update DynamoDB."""
        # Create minimal XLSX (ZIP with xl/ directory)
        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, mode='w', compression=zipfile.ZIP_DEFLATED) as zf:
            zf.writestr('[Content_Types].xml', '<Types></Types>')
            zf.writestr('xl/workbook.xml', '<workbook></workbook>')
        
        xlsx_content = buffer.getvalue()
        s3_key = f'test-docs/{test_job_id}.xlsx'
        s3_client.put_object(
            Bucket=BUCKET_NAME,
            Key=s3_key,
            Body=xlsx_content,
            ContentType='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        )
        
        # Create initial job record
        dynamodb_table.put_item(Item={
            'jobId': test_job_id,
            'status': 'PENDING',
            'fileUrl': f's3://{BUCKET_NAME}/{s3_key}',
            'callbackUrl': 'https://example.com/webhook',
            'schemaChecksum': 'sha256:test',
            'createdAt': '2025-01-01T00:00:00Z',
            'updatedAt': '2025-01-01T00:00:00Z'
        })
        
        # Invoke Lambda
        event = {
            'jobId': test_job_id,
            'fileUrl': f's3://{BUCKET_NAME}/{s3_key}'
        }
        
        response = lambda_client.invoke(
            FunctionName=FUNCTION_NAME,
            InvocationType='RequestResponse',
            Payload=json.dumps(event)
        )
        
        # Verify Lambda response
        payload = json.loads(response['Payload'].read())
        assert payload == {'inputType': 'XLSX'}
        
        # Verify DynamoDB was updated
        item = dynamodb_table.get_item(Key={'jobId': test_job_id})['Item']
        assert item['inputType'] == 'XLSX'
        assert item['status'] == 'RUNNING'


class TestFileTypeDetectionFailures:
    """Test failure scenarios for file type detection."""

    @pytest.mark.integration
    def test_file_type_detection_task_fails_for_unsupported_extension(self, lambda_client, s3_client, dynamodb_table, test_job_id):
        """file_type_detection_task must fail for unsupported file extensions."""
        # Upload PNG file
        png_content = b'\x89PNG\r\n\x1a\n' + b'\x00' * 100
        s3_key = f'test-docs/{test_job_id}.png'
        s3_client.put_object(
            Bucket=BUCKET_NAME,
            Key=s3_key,
            Body=png_content,
            ContentType='image/png'
        )
        
        # Create initial job record
        dynamodb_table.put_item(Item={
            'jobId': test_job_id,
            'status': 'PENDING',
            'fileUrl': f's3://{BUCKET_NAME}/{s3_key}',
            'callbackUrl': 'https://example.com/webhook',
            'schemaChecksum': 'sha256:test',
            'createdAt': '2025-01-01T00:00:00Z',
            'updatedAt': '2025-01-01T00:00:00Z'
        })
        
        # Invoke Lambda
        event = {
            'jobId': test_job_id,
            'fileUrl': f's3://{BUCKET_NAME}/{s3_key}'
        }
        
        response = lambda_client.invoke(
            FunctionName=FUNCTION_NAME,
            InvocationType='RequestResponse',
            Payload=json.dumps(event)
        )
        
        # Verify Lambda failed (FunctionError present)
        assert 'FunctionError' in response
        
        # Verify DynamoDB was NOT updated with inputType
        item = dynamodb_table.get_item(Key={'jobId': test_job_id})['Item']
        assert 'inputType' not in item
        assert item['status'] == 'PENDING'

    @pytest.mark.integration
    def test_file_type_detection_task_fails_for_mime_mismatch(self, lambda_client, s3_client, dynamodb_table, test_job_id):
        """file_type_detection_task must fail when extension and MIME don't match."""
        # Upload file with .pdf extension but PNG content
        png_content = b'\x89PNG\r\n\x1a\n' + b'\x00' * 100
        s3_key = f'test-docs/{test_job_id}.pdf'  # PDF extension
        s3_client.put_object(
            Bucket=BUCKET_NAME,
            Key=s3_key,
            Body=png_content,  # PNG content
            ContentType='image/png'
        )
        
        # Create initial job record
        dynamodb_table.put_item(Item={
            'jobId': test_job_id,
            'status': 'PENDING',
            'fileUrl': f's3://{BUCKET_NAME}/{s3_key}',
            'callbackUrl': 'https://example.com/webhook',
            'schemaChecksum': 'sha256:test',
            'createdAt': '2025-01-01T00:00:00Z',
            'updatedAt': '2025-01-01T00:00:00Z'
        })
        
        # Invoke Lambda
        event = {
            'jobId': test_job_id,
            'fileUrl': f's3://{BUCKET_NAME}/{s3_key}'
        }
        
        response = lambda_client.invoke(
            FunctionName=FUNCTION_NAME,
            InvocationType='RequestResponse',
            Payload=json.dumps(event)
        )
        
        # Verify Lambda failed
        assert 'FunctionError' in response
        
        # Verify DynamoDB was NOT updated with inputType
        item = dynamodb_table.get_item(Key={'jobId': test_job_id})['Item']
        assert 'inputType' not in item
        assert item['status'] == 'PENDING'
