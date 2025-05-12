# Coding Style Conventions

**Version:** 1.0.0

## Overview

This document establishes coding style conventions for the AI Processors system. Consistent coding style is essential for maintainability, readability, and collaboration across the development team.

## Key Principles

1. **Readability**: Code should be clear and easy to understand
2. **Consistency**: Follow consistent patterns and styles throughout the codebase
3. **Simplicity**: Prefer simple solutions over complex ones when possible
4. **Documentation**: Document code appropriately
5. **Testing**: Write testable code with clear behavior

## Python Style Guide

### Code Formatting

The AI Processors system follows [PEP 8](https://www.python.org/dev/peps/pep-0008/) style guide with some additional constraints:

* **Line Length**: Maximum 100 characters per line
* **Indentation**: 4 spaces (no tabs)
* **String Quotes**: Use double quotes for strings by default
* **Docstrings**: Triple double quotes (`"""`) for docstrings
* **Imports**: Group imports in the following order, with a blank line between groups:
  1. Standard library imports
  2. Related third-party imports
  3. Local application/library specific imports
* **Whitespace**: No trailing whitespace; blank lines to separate logical sections

```python
# Good example of imports
import json
import os
from typing import Dict, List, Optional

import boto3
from pydantic import BaseModel

from common.logging import StructuredLogger
from models.document import Document
```

### Naming Conventions

* **Packages/Modules**: Short, lowercase names; no underscores
* **Classes**: CamelCase (CapWords) convention
* **Functions/Methods**: lowercase with underscores (snake_case)
* **Variables**: lowercase with underscores (snake_case)
* **Constants**: UPPERCASE with underscores
* **Type Variables**: CamelCase, preferably with a short uppercase prefix
* **Protected Members**: Prefix with a single underscore (`_protected_method`)
* **Private Members**: Prefix with double underscore (`__private_method`)

```python
# Naming convention examples
DEFAULT_TIMEOUT = 30  # Constant
 
class DocumentProcessor:  # Class
    def process_document(self, document_id: str) -> dict:  # Method
        result = self._extract_metadata(document_id)  # Variable
        return result
        
    def _extract_metadata(self, document_id: str) -> dict:  # Protected method
        # Implementation...
```

### Type Annotations

* Use type annotations for all function parameters and return values
* Use appropriate types from the `typing` module (`Optional`, `List`, `Dict`, etc.)
* Prefer more specific types (e.g., `List[str]` over just `list`)
* Use `Optional[T]` for parameters that might be `None`
* Use `Any` sparingly, only when a more specific type is not appropriate

```python
from typing import Dict, List, Optional, Any, Union

def process_document(
    document: bytes,
    options: Optional[Dict[str, Any]] = None,
    client_id: Optional[str] = None
) -> Dict[str, Union[str, List[str], Dict[str, Any]]]:
    """
    Process a document and extract information.
    
    Args:
        document: The raw document bytes to process
        options: Optional processing options
        client_id: Optional client identifier
        
    Returns:
        A dictionary containing the processed information
    """
    # Implementation...
```

### Error Handling

* Use exceptions for exceptional conditions, not for control flow
* Create custom exception classes for application-specific errors
* Handle exceptions at the appropriate level
* Provide meaningful error messages
* Use specific exception types rather than catching all exceptions

```python
class DocumentProcessingError(Exception):
    """Base exception for document processing errors."""
    pass
    
class DocumentValidationError(DocumentProcessingError):
    """Exception raised when document validation fails."""
    pass
    
class ModelProcessingError(DocumentProcessingError):
    """Exception raised when AI model processing fails."""
    pass

def process_document(document_id: str) -> Dict[str, Any]:
    """Process a document with error handling."""
    try:
        document = document_repository.get_document(document_id)
        if not document:
            raise DocumentValidationError(f"Document not found: {document_id}")
            
        # Process document...
        return result
    except DocumentValidationError as e:
        logger.warning(f"Validation error: {str(e)}", document_id=document_id)
        raise
    except ModelProcessingError as e:
        logger.error(f"Model processing error: {str(e)}", document_id=document_id)
        raise
    except Exception as e:
        logger.error(f"Unexpected error: {str(e)}", document_id=document_id, exc_info=True)
        raise DocumentProcessingError(f"Failed to process document: {document_id}") from e
```

### Documentation

* All modules, classes, functions, and methods should have docstrings
* Use [Google style docstrings](https://google.github.io/styleguide/pyguide.html#38-comments-and-docstrings)
* Document parameters, return values, and raised exceptions
* Include usage examples for complex functions or classes
* Add comments for complex logic that isn't immediately obvious

```python
def extract_tables(
    document: bytes,
    max_tables: int = 10
) -> List[Dict[str, Any]]:
    """
    Extract tables from a document using OCR and AI processing.
    
    This function detects and extracts tabular data from documents,
    converting them to structured data that can be easily processed.
    
    Args:
        document: The document bytes to process
        max_tables: Maximum number of tables to extract (default: 10)
        
    Returns:
        A list of dictionaries containing the extracted tables with
        their structure and content
        
    Raises:
        DocumentValidationError: If the document format is invalid
        ModelProcessingError: If the AI model fails to process the document
        
    Example:
        >>> with open('example.pdf', 'rb') as f:
        ...     document = f.read()
        >>> tables = extract_tables(document)
        >>> for table in tables:
        ...     print(f"Table {table['id']}: {len(table['rows'])} rows")
    """
    # Implementation...
```

### Function and Method Design

* Keep functions focused on a single responsibility
* Limit function length (generally under 50 lines)
* Limit parameters to a reasonable number (generally under 5)
* Use keyword arguments for optional parameters
* Return early for edge cases
* Avoid nested blocks deeper than 3 levels

```python
# Good function design
def validate_document(document: Dict[str, Any]) -> List[str]:
    """Validate a document and return any validation errors."""
    errors = []
    
    # Early return for empty document
    if not document:
        return ["Document is empty"]
    
    # Validate required fields
    if "id" not in document:
        errors.append("Missing required field: id")
    
    if "type" not in document:
        errors.append("Missing required field: type")
    elif document["type"] not in VALID_DOCUMENT_TYPES:
        errors.append(f"Invalid document type: {document['type']}")
    
    # Validate content based on type
    if document.get("type") == "lab_report":
        errors.extend(validate_lab_report(document))
    elif document.get("type") == "certificate":
        errors.extend(validate_certificate(document))
    
    return errors
```

### Classes and Object-Oriented Design

* Follow the Single Responsibility Principle
* Use classes to group related functionality
* Make appropriate use of inheritance and composition
* Initialize instance variables in `__init__`
* Use dataclasses or Pydantic models for data containers
* Implement special methods as needed (`__str__`, `__repr__`, etc.)

```python
from dataclasses import dataclass, field
from typing import List, Optional, Dict, Any
from datetime import datetime

@dataclass
class Document:
    """Represents a document in the system."""
    id: str
    type: str
    content: bytes
    metadata: Dict[str, Any] = field(default_factory=dict)
    created_at: datetime = field(default_factory=datetime.utcnow)
    processed: bool = False
    processing_result: Optional[Dict[str, Any]] = None
    
    def __post_init__(self):
        """Validate document after initialization."""
        if not self.id:
            raise ValueError("Document ID is required")
        if not self.type:
            raise ValueError("Document type is required")
        if not self.content:
            raise ValueError("Document content is required")
            
    def is_processable(self) -> bool:
        """Check if the document can be processed."""
        return not self.processed and self.type in PROCESSABLE_TYPES
        
    def mark_as_processed(self, result: Dict[str, Any]) -> None:
        """Mark the document as processed with the given result."""
        self.processed = True
        self.processing_result = result
```

### Asynchronous Code

* Use `async`/`await` for asynchronous operations
* Clearly differentiate between synchronous and asynchronous functions
* Avoid mixing synchronous and asynchronous code
* Use appropriate concurrency primitives from `asyncio`
* Be explicit about which functions are asynchronous

```python
import asyncio
from typing import List, Dict, Any

async def process_documents(document_ids: List[str]) -> Dict[str, Any]:
    """Process multiple documents concurrently."""
    tasks = []
    for doc_id in document_ids:
        tasks.append(process_document(doc_id))
        
    results = await asyncio.gather(*tasks, return_exceptions=True)
    
    processed_results = {}
    for doc_id, result in zip(document_ids, results):
        if isinstance(result, Exception):
            processed_results[doc_id] = {"error": str(result)}
        else:
            processed_results[doc_id] = result
            
    return processed_results

async def process_document(document_id: str) -> Dict[str, Any]:
    """Process a single document asynchronously."""
    document = await document_repository.get_document(document_id)
    if not document:
        raise ValueError(f"Document not found: {document_id}")
        
    # Async processing steps
    metadata = await extract_metadata(document)
    content = await extract_content(document)
    
    return {
        "document_id": document_id,
        "metadata": metadata,
        "content": content,
        "processed_at": datetime.utcnow().isoformat()
    }
```

## Lambda Function Structure

Lambda functions should follow a consistent structure:

```python
import json
from typing import Dict, Any

from common.logging import StructuredLogger
from services.document_processor import DocumentProcessor

logger = StructuredLogger(__name__)
document_processor = DocumentProcessor()

def handler(event: Dict[str, Any], context: Any) -> Dict[str, Any]:
    """
    Lambda function handler for document processing.
    
    Args:
        event: The event data passed to the Lambda function
        context: The Lambda runtime context
        
    Returns:
        API Gateway response object
    """
    logger.info("Processing document request", aws_request_id=context.aws_request_id)
    
    try:
        # Extract data from event
        body = json.loads(event.get("body", "{}"))
        document_id = body.get("document_id")
        
        if not document_id:
            logger.warning("Missing document_id in request")
            return create_response(400, {"error": "Missing document_id"})
        
        # Process the document
        result = document_processor.process(document_id)
        
        logger.info("Document processed successfully", document_id=document_id)
        return create_response(200, result)
        
    except Exception as e:
        logger.error("Document processing failed", exc_info=e)
        return create_response(500, {"error": "Internal server error"})

def create_response(status_code: int, body: Dict[str, Any]) -> Dict[str, Any]:
    """Create an API Gateway response object."""
    return {
        "statusCode": status_code,
        "headers": {
            "Content-Type": "application/json"
        },
        "body": json.dumps(body)
    }
```

## Testing Conventions

* Write unit tests for all functions and classes
* Use pytest as the testing framework
* Structure tests to match the code structure
* Use fixtures for common setup
* Use mocks for external dependencies
* Name test files with `test_` prefix
* Name test functions with `test_` prefix
* Test for both success and failure cases

```python
import pytest
from unittest.mock import MagicMock, patch
from services.document_processor import DocumentProcessor

@pytest.fixture
def document_processor():
    """Fixture for a DocumentProcessor with mocked dependencies."""
    repository = MagicMock()
    ai_service = MagicMock()
    return DocumentProcessor(repository=repository, ai_service=ai_service)

def test_process_document_success(document_processor):
    """Test successful document processing."""
    # Set up mocks
    document_processor.repository.get_document.return_value = {
        "id": "doc-123",
        "type": "lab_report",
        "content": b"sample content"
    }
    document_processor.ai_service.extract_data.return_value = {
        "fields": {"test_name": "Sample Test", "result": "Pass"}
    }
    
    # Call the function
    result = document_processor.process("doc-123")
    
    # Verify the result
    assert result["document_id"] == "doc-123"
    assert result["fields"]["test_name"] == "Sample Test"
    
    # Verify interactions with dependencies
    document_processor.repository.get_document.assert_called_once_with("doc-123")
    document_processor.ai_service.extract_data.assert_called_once()

def test_process_document_not_found(document_processor):
    """Test document processing when document is not found."""
    # Set up mocks
    document_processor.repository.get_document.return_value = None
    
    # Call the function and verify it raises the expected exception
    with pytest.raises(ValueError, match="Document not found"):
        document_processor.process("doc-123")
```

## Linting and Enforcement

The following tools are used to enforce code style:

* **Black**: Code formatting
* **isort**: Import sorting
* **flake8**: Code linting
* **mypy**: Static type checking
* **pylint**: Comprehensive code analysis
* **pre-commit**: Git hooks for code quality checks

Configuration files for these tools are located in the project root directory.

Example configuration files:

**pyproject.toml** (for Black):
```toml
[tool.black]
line-length = 100
target-version = ['py311']
include = '\.pyi?$'
exclude = '''
/(
    \.git
  | \.hg
  | \.mypy_cache
  | \.tox
  | \.venv
  | _build
  | buck-out
  | build
  | dist
)/
'''
```

**setup.cfg** (for flake8, isort, mypy):
```ini
[flake8]
max-line-length = 100
exclude = .git,__pycache__,build,dist,.venv
ignore = E203, W503

[isort]
profile = black
line_length = 100
multi_line_output = 3

[mypy]
python_version = 3.11
warn_return_any = True
warn_unused_configs = True
disallow_untyped_defs = True
disallow_incomplete_defs = True
```

## Code Review Standards

When submitting code for review, follow these guidelines:

1. **Small Changes**: Keep changes focused and reasonably sized
2. **Documentation**: Update documentation for all changes
3. **Tests**: Include tests for new functionality
4. **Lint**: Ensure code passes all linters
5. **Types**: Add type annotations for all new code
6. **Commit Messages**: Write clear, descriptive commit messages
7. **Self-Review**: Review your own code before submitting

Code reviewers should check for:

1. **Style**: Adherence to coding style conventions
2. **Functionality**: Correctness of the implementation
3. **Performance**: Potential performance issues
4. **Security**: Potential security vulnerabilities
5. **Maintainability**: Code structure and readability
6. **Test Coverage**: Adequate test coverage

## Best Practices

1. **Keep it Simple**: Prefer simple, straightforward solutions
2. **Be Explicit**: Avoid magic or implicit behavior
3. **DRY**: Don't Repeat Yourself, but don't overdo abstraction
4. **Modular Design**: Build modular components with clear boundaries
5. **Clean Interfaces**: Design clean, consistent interfaces
6. **Performance**: Consider performance implications of your code
7. **Error Handling**: Handle errors appropriately and consistently
8. **Security**: Consider security implications of your code

## References

- [PEP 8 – Style Guide for Python Code](https://www.python.org/dev/peps/pep-0008/)
- [PEP 257 – Docstring Conventions](https://www.python.org/dev/peps/pep-0257/)
- [Google Python Style Guide](https://google.github.io/styleguide/pyguide.html)
- [AWS Lambda Python Programming Model](https://docs.aws.amazon.com/lambda/latest/dg/python-programming-model.html)
- [Pydantic Documentation](https://docs.pydantic.dev/)
- [mypy Documentation](https://mypy.readthedocs.io/)