# 3. Module Development

This guide outlines the principles and practices for developing modules within the AI Processors system.

## Module Definition

In our context, a module is a cohesive unit of functionality that serves a specific purpose in the document processing pipeline. Modules can be:

- Lambda function handlers
- Shared service components
- Extraction logic implementations
- AI model integrations

## Module Structure

Every module should follow a consistent structure:

```
module_name/
├── __init__.py           # Version and exports
├── module_main.py        # Main functionality
├── models.py             # Data models (if applicable)
├── exceptions.py         # Module-specific exceptions
├── constants.py          # Module-specific constants
└── utils.py              # Module-specific utilities
```

### `__init__.py`

The `__init__.py` file should:

1. Define the module version
2. Export public interfaces
3. Provide module-level documentation

Example:
```python
"""
Module for processing PDF documents for extraction.

This module handles PDF document processing, text extraction,
and structure analysis.
"""

__version__ = "1.2.3"

from .pdf_processor import PdfProcessor
from .models import PdfAnalysisResult

__all__ = ["PdfProcessor", "PdfAnalysisResult"]
```

## Lambda Function Development

When developing a Lambda function:

1. Create a dedicated directory in `lambda_functions/`
2. Implement the main handler in `app.py`
3. Use dependency injection for services
4. Keep handler functions small and focused
5. Delegate business logic to imported services

Example handler:
```python
import json
import logging
from typing import Dict, Any

from common.models.document import Document
from common.services.s3_service import S3Service
from ai_services.factory import create_ai_service
from extraction.processors.pdf_processor import PdfProcessor

logger = logging.getLogger()
logger.setLevel(logging.INFO)

s3_service = S3Service()
pdf_processor = PdfProcessor()

def handler(event: Dict[str, Any], context: Any) -> Dict[str, Any]:
    """
    Process document extraction request.
    
    Args:
        event: Lambda event payload
        context: Lambda context
        
    Returns:
        Extraction results
    """
    try:
        # Parse request
        bucket = event['bucket']
        key = event['key']
        template_id = event.get('templateId')
        
        # Get document
        document_bytes = s3_service.get_object(bucket, key)
        
        # Process document
        document = Document(content=document_bytes, file_key=key)
        processor_result = pdf_processor.process(document)
        
        # Create AI service
        ai_service = create_ai_service(event.get('modelType', 'claude'))
        
        # Extract with AI
        extraction_result = ai_service.extract(
            processor_result.text,
            template_id=template_id
        )
        
        # Return results
        return {
            'statusCode': 200,
            'body': json.dumps({
                'extractionId': extraction_result.id,
                'results': extraction_result.fields,
                'confidence': extraction_result.confidence
            })
        }
        
    except Exception as e:
        logger.exception(f"Error processing document: {str(e)}")
        return {
            'statusCode': 500,
            'body': json.dumps({
                'error': str(e)
            })
        }
```

## Service Development

When developing a service:

1. Define a clear interface (abstract base class where appropriate)
2. Implement the service with dependency injection
3. Use type hints for all methods
4. Create unit tests for each service
5. Include proper documentation

Example service:
```python
from abc import ABC, abstractmethod
from typing import Optional, Dict, Any

from common.models.document import Document
from common.models.extraction import ExtractionResult


class BaseAiService(ABC):
    """Base interface for AI services."""
    
    @abstractmethod
    def extract(
        self,
        text: str,
        template_id: Optional[str] = None,
        options: Optional[Dict[str, Any]] = None
    ) -> ExtractionResult:
        """
        Extract structured data from document text.
        
        Args:
            text: Document text
            template_id: Optional template ID to guide extraction
            options: Optional extraction options
            
        Returns:
            Structured extraction results
        """
        pass
```

## Data Model Development

When developing data models:

1. Use Pydantic for validation
2. Include field descriptions
3. Define sensible defaults
4. Implement validation methods
5. Include serialization/deserialization methods

Example model:
```python
from datetime import datetime
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field, validator
import uuid


class ExtractionField(BaseModel):
    """Represents an extracted field from a document."""
    
    name: str = Field(..., description="Field name")
    value: str = Field(..., description="Extracted value")
    confidence: float = Field(0.0, description="Confidence score")
    
    @validator('confidence')
    def check_confidence(cls, v):
        """Validate confidence is between 0 and 1."""
        if not 0 <= v <= 1:
            raise ValueError('Confidence must be between 0 and 1')
        return v


class ExtractionResult(BaseModel):
    """Represents document extraction results."""
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), description="Unique extraction ID")
    timestamp: datetime = Field(default_factory=datetime.utcnow, description="Extraction timestamp")
    document_id: str = Field(..., description="Source document ID")
    fields: List[ExtractionField] = Field(default_factory=list, description="Extracted fields")
    raw_response: Optional[Dict[str, Any]] = Field(None, description="Raw AI response")
    metadata: Dict[str, Any] = Field(default_factory=dict, description="Additional metadata")
    version: str = Field("1.0.0", description="Extraction schema version")
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary for storage/transmission."""
        return self.dict(exclude={"raw_response"})
    
    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'ExtractionResult':
        """Create from dictionary."""
        return cls(**data)
```

## Versioning

All modules must follow semantic versioning (X.Y.Z):

1. Update the `__version__` in the module's `__init__.py` file
2. Document changes in a module-specific CHANGELOG.md for significant modules
3. Include version compatibility information in documentation

## Testing

For each module:

1. Create unit tests for all public functions and methods
2. Create integration tests for module interactions
3. Use fixtures for test data
4. Mock external dependencies
5. Test error conditions

Example test:
```python
import pytest
from unittest.mock import Mock
from ai_services.anthropic_service import AnthropicService
from common.models.extraction import ExtractionResult


@pytest.fixture
def mock_anthropic_client():
    """Create a mock Anthropic client."""
    client = Mock()
    client.completions.create.return_value = Mock(
        completion="Product Name: Test Product\nLot Number: ABC123"
    )
    return client


def test_extract(mock_anthropic_client):
    """Test the extract method."""
    service = AnthropicService(client=mock_anthropic_client)
    
    result = service.extract(
        text="This is a test document for Product: Test Product, Lot: ABC123",
        template_id="test-template"
    )
    
    assert isinstance(result, ExtractionResult)
    assert len(result.fields) == 2
    assert result.fields[0].name == "Product Name"
    assert result.fields[0].value == "Test Product"
    assert result.fields[1].name == "Lot Number"
    assert result.fields[1].value == "ABC123"
    
    # Verify client was called with expected parameters
    mock_anthropic_client.completions.create.assert_called_once()
    call_args = mock_anthropic_client.completions.create.call_args[1]
    assert "Extract the following fields" in call_args["prompt"]
    assert "Product Name" in call_args["prompt"]
    assert "Lot Number" in call_args["prompt"]
```

## Documentation

Each module should include:

1. Module-level docstring explaining its purpose
2. Function/method docstrings in Google style format
3. Example usage
4. Version information
5. Dependencies and requirements

## Error Handling

Implement proper error handling:

1. Create module-specific exceptions that inherit from base exceptions
2. Use structured error messages
3. Include context in exceptions
4. Log sufficient information for debugging

Example:
```python
from common.exceptions import ProcessingError


class PdfProcessingError(ProcessingError):
    """Raised when PDF processing fails."""
    pass


def process_pdf(file_content: bytes) -> str:
    """
    Process PDF content.
    
    Args:
        file_content: PDF file bytes
        
    Returns:
        Extracted text
        
    Raises:
        PdfProcessingError: When processing fails
    """
    try:
        # Process PDF
        pass
    except SomeLibraryError as e:
        raise PdfProcessingError(f"Failed to process PDF: {str(e)}") from e
```

## Environment Variables

Use environment variables for configuration:

1. Document all environment variables in module README
2. Provide defaults where appropriate
3. Validate at startup
4. Use parameter store for sensitive values

Example:
```python
import os
from common.services.secrets_service import SecretsService

# Environment variables
MAX_DOCUMENT_SIZE = int(os.environ.get("MAX_DOCUMENT_SIZE", "10485760"))  # 10MB
MODEL_VERSION = os.environ.get("MODEL_VERSION", "claude-2")
API_KEY_SECRET_NAME = os.environ.get("API_KEY_SECRET_NAME")

# Secrets
secrets_service = SecretsService()
API_KEY = secrets_service.get_secret(API_KEY_SECRET_NAME)

if not API_KEY:
    raise ValueError(f"API key not found in secret: {API_KEY_SECRET_NAME}")
```

---
➡️ [Next: Lambda Handlers](./04-lambda-handlers.md)  
⬅️ [Back: Project Structure](./02-project-structure.md)