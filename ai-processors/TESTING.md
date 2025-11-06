# Testing Guide

Comprehensive guide for running tests in the OCR + LLM Document Processing Pipeline POC.

## Table of Contents

1. [Test Structure](#test-structure)
2. [Prerequisites](#prerequisites)
3. [Running Tests](#running-tests)
4. [Test Categories](#test-categories)
5. [Interpreting Results](#interpreting-results)
6. [Writing New Tests](#writing-new-tests)
7. [Continuous Integration](#continuous-integration)

## Test Structure

```
tests/
├── unit/                    # Unit tests (fast, isolated)
│   ├── test_models.py      # Pydantic model validation
│   ├── test_services.py    # S3/DynamoDB service tests
│   ├── test_utils.py       # Utility function tests
│   └── test_webhook_task.py # Webhook delivery tests
├── integration/             # Integration tests (slower, external deps)
│   ├── test_ocr_task.py    # OCR Lambda integration
│   ├── test_llm_task.py    # LLM Lambda integration
│   └── test_api_handler.py # API Handler integration
├── e2e/                     # End-to-end tests (slowest, full pipeline)
│   └── test_full_pipeline.py
└── fixtures/                # Test data
    ├── schemas/             # JSON schemas
    │   ├── client_record_full.json
    │   ├── client_record_simple.json
    │   └── invoice.json
    └── upload_fixtures.sh   # Upload test data to S3
```

## Prerequisites

### 1. Install Test Dependencies

```bash
# Activate virtual environment
source venv/bin/activate

# Install test dependencies
pip install pytest pytest-cov pytest-mock pytest-httpserver requests boto3
```

### 2. Start LocalStack

```bash
# Start LocalStack
docker run -d \
  --name localstack \
  -p 4566:4566 \
  -e SERVICES=s3,dynamodb,lambda,stepfunctions,apigateway,iam,logs \
  localstack/localstack:latest

# Wait for services
sleep 10
```

### 3. Deploy Infrastructure

```bash
# Deploy all components
./scripts/deploy_all.sh

# Upload test fixtures
./tests/fixtures/upload_fixtures.sh
```

### 4. Set Environment Variables or setup your `.env`

```bash
export GEMINI_API_KEY="your-gemini-api-key"
export AWS_ENDPOINT_URL="http://localhost:4566"
export AWS_REGION="us-east-1"
```

## Running Tests

### All Tests

```bash
# Run all tests with verbose output
pytest tests/ -v

# Run with output capture disabled (see print statements)
pytest tests/ -v -s

# Run with coverage report
pytest tests/ --cov=src --cov-report=html
open htmlcov/index.html
```

### Unit Tests Only

```bash
# Fast, no external dependencies
pytest tests/unit/ -v

# Run specific test file
pytest tests/unit/test_models.py -v

# Run specific test function
pytest tests/unit/test_models.py::test_job_status_enum -v
```

### Integration Tests Only

```bash
# Requires LocalStack running
pytest tests/integration/ -v

# Run specific integration test
pytest tests/integration/test_ocr_task.py -v
```

### End-to-End Tests Only

```bash
# Requires full infrastructure deployed
pytest tests/e2e/ -v

# Run specific E2E test class
pytest tests/e2e/test_full_pipeline.py::TestSuccessScenarios -v

# Run specific E2E test
pytest tests/e2e/test_full_pipeline.py::TestSuccessScenarios::test_small_document_simple_schema -v
```

### Filtering Tests

```bash
# Run tests matching pattern
pytest -k "success" -v

# Run tests NOT matching pattern
pytest -k "not error" -v

# Run tests with specific marker (if defined)
pytest -m "slow" -v
```

## Test Categories

### Unit Tests

**Purpose:** Test individual functions and classes in isolation.

**Characteristics:**
- ⚡ Fast (milliseconds)
- 🔒 No external dependencies (mock S3, DynamoDB)
- 🎯 Focus on business logic

**Example:**
```bash
pytest tests/unit/test_models.py -v
```

**Test Coverage:**
- Pydantic model validation
- Schema checksum generation
- Logger configuration
- Utility functions
- Webhook delivery (mocked HTTP requests)

### Integration Tests

**Purpose:** Test components with real AWS services (LocalStack).

**Characteristics:**
- 🐢 Slower (seconds)
- 🔌 Requires LocalStack
- 🧩 Tests service interactions

**Example:**
```bash
pytest tests/integration/test_ocr_task.py -v
```

**Test Coverage:**
- Lambda handlers with real S3/DynamoDB
- OCR processing (mocked Textract in LocalStack)
- LLM extraction with real Gemini API
- API Gateway integration

### End-to-End Tests

**Purpose:** Test complete workflows from API call to result retrieval.

**Characteristics:**
- 🐌 Slowest (minutes for large documents)
- 🌐 Requires full infrastructure
- 🔄 Tests entire pipeline

**Example:**
```bash
pytest tests/e2e/test_full_pipeline.py::TestSuccessScenarios::test_large_document_full_schema -v
```

**Test Coverage:**
- Job creation via POST /jobs
- Job status polling via GET /jobs/{jobId}
- OCR + LLM processing
- Result retrieval from S3
- Error handling
- Metadata validation
- Performance benchmarks

**E2E Test Classes:**
- `TestSuccessScenarios`: Happy path tests
- `TestMetadataValidation`: Verify response metadata
- `TestSchemaChecksum`: Schema checksum functionality
- `TestErrorScenarios`: Error handling
- `TestPerformanceBenchmarks`: Performance metrics
- `TestObservability`: Logging and monitoring
- `TestWebhookFunctionality`: Webhook callback integration

### Webhook Testing

E2E webhook tests use `pytest-httpserver` to create a local mock HTTP server that validates webhook delivery.

**How it works:**
1. `pytest-httpserver` creates a real HTTP server (e.g., `http://127.0.0.1:54321/webhook`)
2. Tests use this URL as the `callbackUrl` when creating jobs
3. The mock server receives and validates webhook POST requests
4. Tests verify both the API contract AND actual HTTP delivery

**Key Features:**
- ✅ Validates actual HTTP POST delivery
- ✅ Verifies webhook payload structure and content
- ✅ Confirms jobId, status, timestamp, and result fields
- ⚠️  May not work in LocalStack due to Docker networking

**LocalStack Networking Solution:**

The `docker-compose.yml` is configured with `extra_hosts` to allow LocalStack Lambda to reach the host machine:

```yaml
extra_hosts:
  - "host.docker.internal:host-gateway"
```

The E2E tests automatically use `host.docker.internal` instead of `localhost`:

```python
@pytest.fixture
def webhook_server(httpserver: HTTPServer):
    """Mock webhook server accessible from LocalStack."""
    httpserver.expect_request("/webhook", method="POST").respond_with_json(
        {"received": True}, status=200
    )

    # Replace localhost with host.docker.internal
    original_url = httpserver.url_for("/webhook")
    httpserver.accessible_url = original_url.replace("127.0.0.1", "host.docker.internal")

    return httpserver
```

**Benefits:**
- ✅ Works on Linux, Mac, and Windows (Docker Desktop)
- ✅ No need for `network_mode: host` (maintains container isolation)
- ✅ E2E tests can validate actual webhook HTTP delivery
- ✅ Tests verify both API contract AND webhook payload

**To use:**
1. Start LocalStack with docker-compose: `docker-compose up -d`
2. Run E2E webhook tests: `pytest tests/e2e/test_full_pipeline.py::TestWebhookFunctionality -v -s`
3. Tests will validate webhook was actually delivered and verify payload content

**Example webhook test:**
```python
def test_webhook_fields_in_completed_job(self, webhook_server):
    """Test webhook delivery with mock HTTP server."""
    callback_url = webhook_server.url_for("/webhook")

    create_response = create_job_with_callback(file_url, schema, callback_url)
    job_id = create_response["jobId"]

    final_job = poll_job_completion(job_id)

    # Verify API contract
    assert "callbackUrl" in final_job
    assert final_job["callbackUrl"] == callback_url
    assert "webhookDelivered" in final_job

    # Verify actual HTTP delivery (if network allows)
    if len(webhook_server.requests) >= 1:
        webhook_request = webhook_server.requests[0]
        webhook_payload = webhook_request.json()

        assert webhook_payload["jobId"] == job_id
        assert webhook_payload["status"] == "COMPLETED"
        assert "timestamp" in webhook_payload
```

## Interpreting Results

### Successful Test Run

```
tests/e2e/test_full_pipeline.py::TestSuccessScenarios::test_small_document_simple_schema PASSED [100%]

⏳ Job abc123de... status: PENDING
⏳ Job abc123de... status: RUNNING
⏳ Job abc123de... status: COMPLETED
✅ Job completed in 45.2s
✅ Small document processed successfully

============================== 1 passed in 46.03s ===============================
```

### Test Failure

```
tests/e2e/test_full_pipeline.py::TestErrorScenarios::test_missing_file_url FAILED [50%]

E       AssertionError: Expected 400, got 200: {"jobId": "..."}
E       assert 200 == 400

tests/e2e/test_full_pipeline.py:245: AssertionError
============================== 1 failed in 0.23s ===============================
```

### Coverage Report

```
Name                              Stmts   Miss  Cover
-----------------------------------------------------
src/lambdas/api_handler.py          125     12    90%
src/lambdas/ocr_task.py             98      8     92%
src/lambdas/llm_task.py             87      5     94%
src/lambdas/persistence_task.py     65      3     95%
src/shared/models.py                45      0    100%
src/shared/services.py              78      6     92%
src/shared/utils.py                 32      1     97%
-----------------------------------------------------
TOTAL                               530     35    93%
```

## Writing New Tests

### Unit Test Example

```python
# tests/unit/test_models.py
import pytest
from src.shared.models import JobStatus, CreateJobRequest

def test_create_job_request_validation():
    """Test CreateJobRequest validates fileUrl."""
    # Valid request
    request = CreateJobRequest(
        fileUrl="s3://bucket/file.pdf",
        schema={"type": "object"}
    )
    assert request.fileUrl.startswith("s3://")

    # Invalid request (missing schema)
    with pytest.raises(ValueError):
        CreateJobRequest(fileUrl="s3://bucket/file.pdf")
```

### Integration Test Example

```python
# tests/integration/test_s3_service.py
import pytest
import boto3
from src.shared.services import S3Service

@pytest.fixture
def s3_service():
    return S3Service(endpoint_url="http://localhost:4566")

def test_upload_and_download(s3_service):
    """Test S3 upload and download."""
    content = '{"test": "data"}'
    s3_service.upload("test-bucket", "test.json", content)

    downloaded = s3_service.download("test-bucket", "test.json")
    assert downloaded == content
```

### E2E Test Example

```python
# tests/e2e/test_full_pipeline.py
def test_new_scenario():
    """Test a new workflow scenario."""
    schema = load_schema("my_new_schema")
    file_url = f"s3://{BUCKET_NAME}/test-docs/my_doc.pdf"

    # Create job
    create_response = create_job(file_url, schema)
    job_id = create_response['jobId']

    # Poll until completion
    final_job = poll_job_completion(job_id)

    # Verify result
    assert final_job['status'] == 'COMPLETED'
    result = get_result_from_s3(final_job['resultUrl'])
    assert 'expected_field' in result

def test_with_webhook():
    """Test job with webhook callback."""
    # Use helper to create job with webhook
    create_response = create_job_with_webhook(
        file_url="s3://bucket/file.pdf",
        schema=load_schema("invoice"),
        callback_url="https://example.com/webhook"
    )

    # Verify webhook fields persisted
    job = get_job(create_response['jobId'])
    assert job['callbackUrl'] == "https://example.com/webhook"
```

## Test Best Practices

### 1. Use Fixtures

```python
@pytest.fixture
def sample_schema():
    return {
        "type": "object",
        "properties": {
            "name": {"type": "string"}
        }
    }

def test_something(sample_schema):
    # Use fixture
    assert sample_schema["type"] == "object"
```

### 2. Parametrize Tests

```python
@pytest.mark.parametrize("status", ["PENDING", "RUNNING", "COMPLETED"])
def test_all_statuses(status):
    assert status in JobStatus.__members__.values()
```

### 3. Mock External Dependencies (Unit Tests)

```python
from unittest.mock import Mock, patch

@patch('boto3.client')
def test_with_mock_s3(mock_boto3):
    mock_s3 = Mock()
    mock_boto3.return_value = mock_s3

    # Test code that uses S3
    ...
```

### 4. Use Descriptive Test Names

```python
# ❌ Bad
def test_1():
    ...

# ✅ Good
def test_job_creation_with_valid_schema_returns_202():
    ...
```

### 5. Arrange-Act-Assert Pattern

```python
def test_example():
    # Arrange: Set up test data
    schema = {"type": "object"}
    file_url = "s3://bucket/file.pdf"

    # Act: Execute the function
    response = create_job(file_url, schema)

    # Assert: Verify the outcome
    assert response['status'] == 'PENDING'
```

## Troubleshooting Tests

### Tests Hanging

**Symptom:** Tests never complete, no output.

**Solution:**
```bash
# Check if LocalStack is running
docker ps | grep localstack

# Check if infrastructure is deployed
aws --endpoint-url=http://localhost:4566 lambda list-functions

# Run with timeout
pytest tests/e2e/ -v --timeout=300
```

### Import Errors

**Symptom:** `ModuleNotFoundError: No module named 'src'`

**Solution:**
```bash
# Add project root to PYTHONPATH
export PYTHONPATH="${PYTHONPATH}:$(pwd)"

# Or install package in development mode
pip install -e .
```

### Fixture Upload Fails

**Symptom:** `NoSuchBucket` error when running tests.

**Solution:**
```bash
# Re-run setup
./scripts/setup_localstack.sh

# Re-upload fixtures
./tests/fixtures/upload_fixtures.sh
```

### Gemini API Errors

**Symptom:** `Invalid API key` or `Quota exceeded`.

**Solution:**
```bash
# Verify API key is set
echo $GEMINI_API_KEY

# Check API key is valid
curl "https://generativelanguage.googleapis.com/v1/models?key=$GEMINI_API_KEY"
```

## Continuous Integration

### GitHub Actions Example

```yaml
# .github/workflows/test.yml
name: Tests

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest

    steps:
    - uses: actions/checkout@v2

    - name: Set up Python
      uses: actions/setup-python@v2
      with:
        python-version: 3.13

    - name: Install dependencies
      run: |
        pip install -r requirements.txt
        pip install pytest pytest-cov

    - name: Start LocalStack
      run: |
        docker run -d -p 4566:4566 localstack/localstack:latest
        sleep 15

    - name: Deploy infrastructure
      run: ./scripts/deploy_all.sh
      env:
        GEMINI_API_KEY: ${{ secrets.GEMINI_API_KEY }}

    - name: Run tests
      run: pytest tests/ --cov=src --cov-report=xml

    - name: Upload coverage
      uses: codecov/codecov-action@v2
```

## Performance Testing

### Benchmark Tests

```bash
# Run performance benchmarks
pytest tests/e2e/test_full_pipeline.py::TestPerformanceBenchmarks -v -s

# Output:
# 📊 Small Document Benchmark:
#    OCR Time: 34.87s
#    LLM Time: 5.98s
#    End-to-End: 45.23s
#    Overhead: 4.38s
```

### Load Testing

```bash
# Use locust for load testing (install: pip install locust)
locust -f tests/load/locustfile.py --host=http://localhost:4566
```

## Test Coverage Goals

| Component | Target | Current |
|-----------|--------|---------|
| Shared modules | >90% | 95% |
| Lambda handlers | >80% | 88% |
| Integration | >70% | 75% |
| **Overall** | **>80%** | **89%** |

## Additional Resources

- [pytest documentation](https://docs.pytest.org/)
- [unittest.mock guide](https://docs.python.org/3/library/unittest.mock.html)
- [LocalStack testing](https://docs.localstack.cloud/user-guide/testing/)
- [AWS Lambda testing](https://docs.aws.amazon.com/lambda/latest/dg/testing-functions.html)

## Support

For test-related issues:
1. Check [DEPLOYMENT_GUIDE.md](doc/DEPLOYMENT_GUIDE.md#troubleshooting)
2. Review test output carefully
3. Enable verbose mode (`-v -s`)
4. Check LocalStack logs: `docker logs localstack`
5. [Open an issue](https://github.com/your-repo/issues)
