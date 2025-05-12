# Testing Guidelines

**Version:** 1.0.0

## Overview

This document outlines the testing strategy and guidelines for the AI Processors system. Comprehensive testing is essential to ensure reliable, maintainable, and high-quality code that functions correctly in production environments.

## Key Principles

1. **Test-Driven Development**: Write tests before or alongside code implementation
2. **Comprehensive Coverage**: Test all code paths and edge cases
3. **Isolation**: Tests should be independent and not affect each other
4. **Automation**: Tests should be automated and run as part of CI/CD pipelines
5. **Mocking**: Use mocks and stubs to isolate components and test them independently
6. **Readability**: Tests should be clear and serve as documentation

## Testing Levels

### Unit Tests

Unit tests focus on verifying the behavior of individual functions, methods, or classes in isolation.

#### Guidelines

* Test one concept per test function
* Use descriptive test names that explain what is being tested
* Mock external dependencies and services
* Test both success and failure paths
* Keep tests fast and lightweight
* Aim for high code coverage (>90%)

#### Example

```python
# src/services/document_parser.py
class DocumentParser:
    def parse_metadata(self, document_bytes: bytes) -> dict:
        """Parse metadata from document bytes."""
        # Implementation...
        if not document_bytes:
            raise ValueError("Empty document")
        # Parse logic...
        return {"title": "Example", "created_at": "2023-01-01"}

# tests/unit/services/test_document_parser.py
import pytest
from services.document_parser import DocumentParser

class TestDocumentParser:
    def setup_method(self):
        self.parser = DocumentParser()
        
    def test_parse_metadata_returns_dictionary(self):
        """Test that parse_metadata returns a dictionary with expected keys."""
        # Arrange
        document_bytes = b"Sample document content"
        
        # Act
        result = self.parser.parse_metadata(document_bytes)
        
        # Assert
        assert isinstance(result, dict)
        assert "title" in result
        assert "created_at" in result
        
    def test_parse_metadata_raises_error_for_empty_document(self):
        """Test that parse_metadata raises ValueError for empty document."""
        # Arrange
        document_bytes = b""
        
        # Act/Assert
        with pytest.raises(ValueError, match="Empty document"):
            self.parser.parse_metadata(document_bytes)
```

### Integration Tests

Integration tests verify that different components of the system work together correctly.

#### Guidelines

* Test interactions between multiple components
* Use real dependencies for critical integrations
* Mock external services that are not part of the test scope
* Focus on interface contracts and data flow
* Test failure scenarios and error handling

#### Example

```python
# tests/integration/test_document_processing.py
import pytest
from unittest.mock import MagicMock
from services.document_processor import DocumentProcessor
from services.document_repository import DocumentRepository
from services.ai_service import AIService

class TestDocumentProcessingIntegration:
    def setup_method(self):
        # Use the real DocumentRepository but mock its database connection
        self.document_repo = DocumentRepository()
        self.document_repo.db_client = MagicMock()
        
        # Use the real AIService but mock its AI provider client
        self.ai_service = AIService()
        self.ai_service.ai_client = MagicMock()
        
        # Real DocumentProcessor with partially mocked dependencies
        self.processor = DocumentProcessor(
            document_repository=self.document_repo,
            ai_service=self.ai_service
        )
        
    def test_process_document_end_to_end(self):
        """Test the complete document processing flow."""
        # Arrange
        document_id = "doc-123"
        document_content = b"Sample document content"
        
        # Mock the repository to return a document
        self.document_repo.get_document.return_value = {
            "id": document_id,
            "content": document_content,
            "type": "lab_report"
        }
        
        # Mock the AI service to return processed data
        self.ai_service.extract_data.return_value = {
            "fields": {"test_name": "Sample Test", "result": "Pass"}
        }
        
        # Act
        result = self.processor.process_document(document_id)
        
        # Assert
        assert result["document_id"] == document_id
        assert "fields" in result
        assert result["fields"]["test_name"] == "Sample Test"
        
        # Verify interactions between components
        self.document_repo.get_document.assert_called_once_with(document_id)
        self.ai_service.extract_data.assert_called_once()
        self.document_repo.update_document.assert_called_once()
```

### Functional Tests

Functional tests verify that the system meets its requirements from an end-user perspective.

#### Guidelines

* Test full user workflows and scenarios
* Use real interfaces (API endpoints, Lambda handlers)
* Minimize mocking to test actual behavior
* Include positive and negative test cases
* Test all API endpoints and event handlers

#### Example

```python
# tests/functional/test_document_api.py
import json
import pytest
import boto3
from unittest.mock import patch
from moto import mock_dynamodb, mock_s3
from app import create_app

@mock_dynamodb
@mock_s3
class TestDocumentAPI:
    def setup_method(self):
        # Set up mock AWS services
        self.dynamodb = boto3.resource('dynamodb', region_name='us-east-1')
        self.s3 = boto3.resource('s3', region_name='us-east-1')
        
        # Create mock tables and buckets
        self.setup_dynamodb_tables()
        self.setup_s3_buckets()
        
        # Create test application
        self.app = create_app('testing')
        self.client = self.app.test_client()
        
    def setup_dynamodb_tables(self):
        # Create documents table
        self.dynamodb.create_table(
            TableName='documents',
            KeySchema=[{'AttributeName': 'id', 'KeyType': 'HASH'}],
            AttributeDefinitions=[{'AttributeName': 'id', 'AttributeType': 'S'}],
            ProvisionedThroughput={'ReadCapacityUnits': 5, 'WriteCapacityUnits': 5}
        )
        
    def setup_s3_buckets(self):
        # Create document storage bucket
        self.s3.create_bucket(Bucket='document-storage')
        
    def test_upload_document(self):
        """Test the document upload API endpoint."""
        # Arrange
        with open('tests/fixtures/sample_document.pdf', 'rb') as f:
            document_content = f.read()
            
        # Act
        response = self.client.post(
            '/api/documents',
            data={
                'document': (BytesIO(document_content), 'test.pdf'),
                'document_type': 'lab_report',
                'client_id': 'client-123'
            },
            content_type='multipart/form-data'
        )
        
        # Assert
        assert response.status_code == 201
        data = json.loads(response.data)
        assert 'document_id' in data
        
        # Verify the document was stored in DynamoDB
        documents_table = self.dynamodb.Table('documents')
        document = documents_table.get_item(Key={'id': data['document_id']})
        assert 'Item' in document
        assert document['Item']['client_id'] == 'client-123'
        
        # Verify the document content was stored in S3
        s3_object = self.s3.Object('document-storage', data['document_id'])
        assert s3_object.get()['Body'].read() == document_content
```

### Load Tests

Load tests evaluate system performance under expected and peak loads.

#### Guidelines

* Define realistic load scenarios based on expected usage
* Test system performance at normal, high, and peak loads
* Monitor key metrics (latency, throughput, error rate, resource utilization)
* Identify bottlenecks and performance limitations
* Run load tests in an environment similar to production

#### Example

```python
# tests/load/test_processing_performance.py
import time
import threading
import statistics
from concurrent.futures import ThreadPoolExecutor
import boto3
import pytest

class TestProcessingPerformance:
    def setup_method(self):
        self.api_endpoint = "https://api-test.example.com/documents/process"
        self.document_ids = self.generate_test_document_ids(100)
        
    def generate_test_document_ids(self, count):
        """Generate test document IDs that exist in the test environment."""
        # Implementation to create or retrieve test documents
        return [f"test-doc-{i}" for i in range(count)]
        
    def process_document(self, document_id):
        """Process a single document and measure processing time."""
        start_time = time.time()
        
        # Call the API to process the document
        response = requests.post(
            self.api_endpoint,
            json={"document_id": document_id}
        )
        
        end_time = time.time()
        processing_time = end_time - start_time
        
        return {
            "document_id": document_id,
            "status_code": response.status_code,
            "processing_time": processing_time,
            "success": response.status_code == 200
        }
        
    def test_concurrent_processing(self):
        """Test processing performance with concurrent requests."""
        # Test parameters
        num_documents = 100
        concurrency = 10
        
        # Process documents concurrently
        results = []
        with ThreadPoolExecutor(max_workers=concurrency) as executor:
            futures = [executor.submit(self.process_document, doc_id) 
                      for doc_id in self.document_ids[:num_documents]]
            
            for future in futures:
                results.append(future.result())
        
        # Analyze results
        processing_times = [r["processing_time"] for r in results if r["success"]]
        success_rate = sum(1 for r in results if r["success"]) / len(results)
        
        # Assert performance requirements
        assert success_rate >= 0.95  # At least 95% success rate
        assert statistics.median(processing_times) < 2.0  # Median time under 2 seconds
        assert statistics.quantiles(processing_times, n=100)[95] < 5.0  # 95th percentile under 5 seconds
```

## Testing Infrastructure

### Test Organization

```
tests/
├── unit/                   # Unit tests
│   ├── services/           # Tests for service modules
│   ├── models/             # Tests for data models
│   └── utils/              # Tests for utility functions
├── integration/            # Integration tests
│   ├── repositories/       # Tests for data repositories
│   ├── services/           # Tests for service integrations
│   └── handlers/           # Tests for Lambda handlers
├── functional/             # Functional tests
│   ├── api/                # Tests for API endpoints
│   └── events/             # Tests for event processing
├── load/                   # Load tests
├── fixtures/               # Test fixtures
└── conftest.py             # pytest configuration
```

### Testing Tools

* **pytest**: Primary testing framework
* **moto**: AWS service mocking
* **pytest-mock**: Mocking and patching
* **pytest-cov**: Code coverage reporting
* **locust**: Load testing
* **hypothesis**: Property-based testing

### Test Configuration

**conftest.py**:
```python
import os
import pytest
import boto3
from moto import mock_dynamodb, mock_s3, mock_ssm

# Set test environment variables
os.environ["ENVIRONMENT"] = "test"
os.environ["AWS_DEFAULT_REGION"] = "us-east-1"

@pytest.fixture(scope="function")
def aws_credentials():
    """Provide mock AWS credentials for tests."""
    os.environ["AWS_ACCESS_KEY_ID"] = "testing"
    os.environ["AWS_SECRET_ACCESS_KEY"] = "testing"
    os.environ["AWS_SECURITY_TOKEN"] = "testing"
    os.environ["AWS_SESSION_TOKEN"] = "testing"
    yield

@pytest.fixture(scope="function")
def dynamodb(aws_credentials):
    """Provide a mock DynamoDB resource."""
    with mock_dynamodb():
        yield boto3.resource("dynamodb", region_name="us-east-1")

@pytest.fixture(scope="function")
def s3(aws_credentials):
    """Provide a mock S3 resource."""
    with mock_s3():
        yield boto3.resource("s3", region_name="us-east-1")

@pytest.fixture(scope="function")
def ssm(aws_credentials):
    """Provide a mock SSM client."""
    with mock_ssm():
        yield boto3.client("ssm", region_name="us-east-1")

@pytest.fixture(scope="function")
def documents_table(dynamodb):
    """Create a mock documents table."""
    table = dynamodb.create_table(
        TableName="documents",
        KeySchema=[{"AttributeName": "id", "KeyType": "HASH"}],
        AttributeDefinitions=[{"AttributeName": "id", "AttributeType": "S"}],
        ProvisionedThroughput={"ReadCapacityUnits": 5, "WriteCapacityUnits": 5}
    )
    yield table
```

## Mocking Strategies

### AWS Service Mocking

```python
import boto3
import pytest
from moto import mock_dynamodb, mock_s3

@mock_dynamodb
def test_document_repository_get_document():
    """Test retrieving a document from DynamoDB."""
    # Set up mock DynamoDB table
    dynamodb = boto3.resource('dynamodb', region_name='us-east-1')
    table = dynamodb.create_table(
        TableName='documents',
        KeySchema=[{'AttributeName': 'id', 'KeyType': 'HASH'}],
        AttributeDefinitions=[{'AttributeName': 'id', 'AttributeType': 'S'}],
        ProvisionedThroughput={'ReadCapacityUnits': 5, 'WriteCapacityUnits': 5}
    )
    
    # Insert test data
    table.put_item(Item={
        'id': 'doc-123',
        'type': 'lab_report',
        'client_id': 'client-456',
        'status': 'pending'
    })
    
    # Import repository after mock setup to ensure it uses the mock DynamoDB
    from repositories.document_repository import DocumentRepository
    
    # Test the repository
    repository = DocumentRepository(table_name='documents')
    document = repository.get_document('doc-123')
    
    # Assertions
    assert document is not None
    assert document['id'] == 'doc-123'
    assert document['type'] == 'lab_report'
```

### AI Service Mocking

```python
import pytest
from unittest.mock import patch, MagicMock
from services.ai_service import AnthropicService

def test_anthropic_service_extract_data():
    """Test the Anthropic service's extract_data method."""
    # Create mock Anthropic client
    mock_client = MagicMock()
    mock_client.messages.create.return_value = {
        "content": [
            {
                "type": "text",
                "text": """
                {
                    "fields": {
                        "test_name": "Sample Test",
                        "result": "Pass",
                        "value": 42.5,
                        "unit": "mg/dL"
                    }
                }
                """
            }
        ]
    }
    
    # Create service with mock client
    service = AnthropicService(api_key="test-key")
    service.client = mock_client
    
    # Test the service
    document_content = b"Sample document content"
    result = service.extract_data(document_content)
    
    # Assertions
    assert result is not None
    assert "fields" in result
    assert result["fields"]["test_name"] == "Sample Test"
    assert result["fields"]["result"] == "Pass"
    assert result["fields"]["value"] == 42.5
    
    # Verify the mock was called correctly
    mock_client.messages.create.assert_called_once()
    call_args = mock_client.messages.create.call_args[1]
    assert call_args["model"] == "claude-3-sonnet-20240229"
    assert "Sample document content" in call_args["messages"][0]["content"]
```

## Test Data Management

### Test Fixtures

```python
import pytest
import json
from pathlib import Path

@pytest.fixture
def sample_lab_report():
    """Load a sample lab report document from a fixture file."""
    fixture_path = Path(__file__).parent / '../fixtures/lab_report.pdf'
    with open(fixture_path, 'rb') as f:
        return f.read()

@pytest.fixture
def sample_lab_report_data():
    """Load expected extraction data for a sample lab report."""
    fixture_path = Path(__file__).parent / '../fixtures/lab_report_data.json'
    with open(fixture_path, 'r') as f:
        return json.load(f)

@pytest.fixture
def mock_document_repository():
    """Create a mock document repository."""
    mock_repo = MagicMock()
    mock_repo.get_document.return_value = {
        "id": "doc-123",
        "type": "lab_report",
        "client_id": "client-456",
        "status": "pending"
    }
    return mock_repo
```

### Factory Methods

```python
def create_test_document(
    document_id: str = "doc-123",
    document_type: str = "lab_report",
    client_id: str = "client-456",
    status: str = "pending",
    **kwargs
):
    """Create a test document with the given attributes."""
    document = {
        "id": document_id,
        "type": document_type,
        "client_id": client_id,
        "status": status,
        "created_at": "2023-01-01T12:00:00Z"
    }
    document.update(kwargs)
    return document

def create_test_ai_model_response(
    fields: dict = None,
    confidence: float = 0.95,
    model_id: str = "claude-3-sonnet-20240229"
):
    """Create a test AI model response."""
    if fields is None:
        fields = {
            "test_name": "Sample Test",
            "result": "Pass",
            "value": 42.5,
            "unit": "mg/dL"
        }
        
    return {
        "fields": fields,
        "metadata": {
            "confidence": confidence,
            "model_id": model_id,
            "processing_time": 1.23
        }
    }
```

## Testing AWS Lambda Functions

```python
import pytest
import json
from unittest.mock import patch, MagicMock

def test_document_processing_lambda():
    """Test the document processing Lambda function."""
    # Mock dependencies
    mock_document_processor = MagicMock()
    mock_document_processor.process.return_value = {
        "document_id": "doc-123",
        "status": "processed",
        "fields": {"test_name": "Sample Test", "result": "Pass"}
    }
    
    # Import the handler after mocking dependencies
    with patch('handlers.document_processor.DocumentProcessor', return_value=mock_document_processor):
        from handlers.document_processor import handler
        
        # Create test event
        event = {
            "Records": [
                {
                    "s3": {
                        "bucket": {
                            "name": "document-storage"
                        },
                        "object": {
                            "key": "doc-123.pdf"
                        }
                    }
                }
            ]
        }
        
        # Create mock context
        context = MagicMock()
        context.aws_request_id = "req-789"
        
        # Call the handler
        result = handler(event, context)
        
        # Assertions
        assert result["statusCode"] == 200
        response_body = json.loads(result["body"])
        assert response_body["document_id"] == "doc-123"
        assert response_body["status"] == "processed"
        
        # Verify the processor was called correctly
        mock_document_processor.process.assert_called_once_with("doc-123")
```

## Continuous Integration

### Test Execution in CI/CD

```yaml
# .github/workflows/test.yml
name: Run Tests

on:
  push:
    branches: [ main, dev ]
  pull_request:
    branches: [ main, dev ]

jobs:
  test:
    runs-on: ubuntu-latest
    
    steps:
    - uses: actions/checkout@v3
    
    - name: Set up Python
      uses: actions/setup-python@v4
      with:
        python-version: '3.11'
        
    - name: Install Poetry
      run: |
        curl -sSL https://install.python-poetry.org | python3 -
        
    - name: Install dependencies
      run: |
        poetry install
        
    - name: Lint with flake8
      run: |
        poetry run flake8 src tests
        
    - name: Type check with mypy
      run: |
        poetry run mypy src
        
    - name: Run unit tests
      run: |
        poetry run pytest tests/unit -v
        
    - name: Run integration tests
      run: |
        poetry run pytest tests/integration -v
        
    - name: Generate coverage report
      run: |
        poetry run pytest --cov=src --cov-report=xml
        
    - name: Upload coverage report
      uses: codecov/codecov-action@v2
      with:
        file: ./coverage.xml
```

## Test-Driven Development Workflow

1. **Write the Test**: Start by writing a test for the functionality you want to implement
2. **Run the Test**: Verify that the test fails since the functionality doesn't exist yet
3. **Implement the Functionality**: Write the minimum code needed to make the test pass
4. **Run the Tests**: Verify that all tests pass, including the new one
5. **Refactor**: Clean up the code while ensuring all tests still pass
6. **Repeat**: Continue with the next piece of functionality

### TDD Example

```python
# Step 1: Write the test
def test_extract_test_result_from_lab_report():
    """Test extracting test results from a lab report."""
    # Arrange
    parser = LabReportParser()
    lab_report_text = """
    Test Name: Glucose
    Result: 95
    Unit: mg/dL
    Reference Range: 70-99
    """
    
    # Act
    result = parser.extract_test_result(lab_report_text)
    
    # Assert
    assert result["test_name"] == "Glucose"
    assert result["value"] == 95
    assert result["unit"] == "mg/dL"
    assert result["reference_range"] == "70-99"

# Step 3: Implement the functionality
class LabReportParser:
    def extract_test_result(self, text: str) -> dict:
        """Extract test results from lab report text."""
        result = {}
        lines = text.strip().split("\n")
        
        for line in lines:
            if ":" not in line:
                continue
                
            key, value = [part.strip() for part in line.split(":", 1)]
            
            if key == "Test Name":
                result["test_name"] = value
            elif key == "Result":
                result["value"] = int(value)
            elif key == "Unit":
                result["unit"] = value
            elif key == "Reference Range":
                result["reference_range"] = value
                
        return result
```

## Test Coverage

* Use pytest-cov to measure test coverage
* Aim for at least 90% code coverage
* Focus on covering critical paths and error handling
* Track coverage trends over time
* Enforce minimum coverage requirements in CI/CD

```bash
# Run tests with coverage reporting
poetry run pytest --cov=src --cov-report=term --cov-report=html

# View HTML coverage report
open htmlcov/index.html
```

## Best Practices

1. **Test Isolation**: Tests should not depend on each other
2. **Fast Tests**: Keep tests fast to encourage frequent running
3. **Realistic Data**: Use realistic test data that represents actual use cases
4. **Test Edge Cases**: Include tests for boundary conditions and edge cases
5. **Readable Tests**: Write clear, expressive tests that serve as documentation
6. **Maintainable Tests**: Refactor tests along with code to keep them maintainable
7. **Continuous Testing**: Run tests automatically on code changes
8. **Test Environments**: Use stable, isolated test environments

## References

- [pytest Documentation](https://docs.pytest.org/)
- [moto Documentation](https://github.com/spulec/moto)
- [AWS Lambda Testing Best Practices](https://docs.aws.amazon.com/lambda/latest/dg/lambda-testing.html)
- [Python Testing with pytest (Book by Brian Okken)](https://pragprog.com/titles/bopytest/python-testing-with-pytest/)
- [Test-Driven Development By Example (Book by Kent Beck)](https://www.amazon.com/Test-Driven-Development-Kent-Beck/dp/0321146530)