# 2. Project Structure

The AI Processors project follows a standard Python project structure organized by features and optimized for AWS Lambda deployment.

## Repository Structure

```text
ai-processors/
├── docs/                           # Documentation
│   ├── 00-DEVELOPMENT_GUIDELINES.md
│   └── ...
├── pyproject.toml                  # Poetry configuration file
├── poetry.lock                     # Locked dependencies
├── README.md                       # Project overview
├── template.yaml                   # AWS SAM/CloudFormation template
├── src/                            # Source code
│   ├── common/                     # Shared libraries
│   │   ├── __init__.py
│   │   ├── constants.py            # Common constants
│   │   ├── exceptions.py           # Custom exceptions
│   │   ├── logging.py              # Logging configuration
│   │   ├── models/                 # Shared data models
│   │   │   ├── __init__.py
│   │   │   ├── document.py         # Document data models
│   │   │   ├── extraction.py       # Data extraction models
│   │   │   └── template.py         # Template models
│   │   ├── services/               # Shared services
│   │   │   ├── __init__.py
│   │   │   ├── s3_service.py       # S3 operations
│   │   │   ├── dynamo_service.py   # DynamoDB operations
│   │   │   └── secrets_service.py  # Secrets management
│   │   └── utils/                  # Utility functions
│   │       ├── __init__.py
│   │       ├── time_utils.py       # Time utilities
│   │       ├── validation.py       # Validation utilities
│   │       └── parsing.py          # Parsing utilities
│   ├── lambda_functions/           # Lambda function handlers
│   │   ├── __init__.py
│   │   ├── document_processor/     # Document processing function
│   │   │   ├── __init__.py
│   │   │   ├── app.py              # Lambda handler
│   │   │   ├── requirements.txt    # Function-specific requirements
│   │   │   └── README.md           # Function documentation
│   │   ├── template_manager/       # Template management function
│   │   │   ├── __init__.py
│   │   │   ├── app.py              # Lambda handler
│   │   │   ├── requirements.txt    # Function-specific requirements
│   │   │   └── README.md           # Function documentation
│   │   └── model_router/           # AI Model routing function
│   │       ├── __init__.py
│   │       ├── app.py              # Lambda handler
│   │       ├── requirements.txt    # Function-specific requirements
│   │       └── README.md           # Function documentation
│   ├── ai_services/                # AI integration services
│   │   ├── __init__.py
│   │   ├── base.py                 # Base AI service interface
│   │   ├── anthropic_service.py    # Claude integration
│   │   ├── openai_service.py       # GPT integration
│   │   └── factory.py              # AI service factory
│   ├── extraction/                 # Extraction logic
│   │   ├── __init__.py
│   │   ├── extractors/             # Field extractors
│   │   │   ├── __init__.py
│   │   │   ├── base_extractor.py   # Base extractor class
│   │   │   ├── text_extractor.py   # Text extraction
│   │   │   └── table_extractor.py  # Table extraction
│   │   ├── processors/             # Document processors
│   │   │   ├── __init__.py
│   │   │   ├── pdf_processor.py    # PDF processing
│   │   │   └── image_processor.py  # Image processing
│   │   └── validators/             # Validation logic
│   │       ├── __init__.py
│   │       ├── field_validator.py  # Field validation
│   │       └── schema_validator.py # Schema validation
│   └── api/                        # API interfaces
│       ├── __init__.py
│       ├── models/                 # API models
│       │   ├── __init__.py
│       │   ├── requests.py         # Request models
│       │   └── responses.py        # Response models
│       ├── routes/                 # API routes
│       │   ├── __init__.py
│       │   ├── extraction.py       # Extraction endpoints
│       │   └── templates.py        # Template endpoints
│       └── middleware/             # API middleware
│           ├── __init__.py
│           ├── auth.py             # Authentication middleware
│           └── error_handler.py    # Error handling middleware
├── layers/                         # Lambda layers
│   ├── common_layer/               # Shared dependencies
│   │   ├── requirements.txt        # Layer dependencies
│   │   └── build.sh                # Layer build script
│   └── ai_models_layer/           # AI model dependencies
│       ├── requirements.txt        # Layer dependencies
│       └── build.sh                # Layer build script
├── tests/                          # Test suite
│   ├── __init__.py
│   ├── conftest.py                 # Test fixtures
│   ├── unit/                       # Unit tests
│   │   ├── __init__.py
│   │   ├── test_extractors.py      # Extractor tests
│   │   └── test_validators.py      # Validator tests
│   ├── integration/                # Integration tests
│   │   ├── __init__.py
│   │   ├── test_document_flow.py   # Document flow tests
│   │   └── test_api.py             # API tests
│   └── resources/                  # Test resources
│       ├── sample_documents/       # Sample test documents
│       └── test_templates/         # Test templates
```

## Key Structure Components

### 1. Lambda Functions

Each Lambda function is organized in its own directory with:
- `app.py` - Main handler function
- `requirements.txt` - Function-specific dependencies
- README with function purpose and usage

Functions follow the single-responsibility principle and are organized by feature domain.

### 2. Common Libraries

Shared code is organized in the `common` package:
- Models - Data models using Pydantic
- Services - AWS service clients and operations
- Utils - Reusable utility functions

These are packaged into Lambda layers for reuse across functions.

### 3. AI Services

The `ai_services` package provides a consistent interface to different AI models:
- Base abstract class defining the interface
- Implementation for each supported AI provider
- Factory for creating appropriate service instances

This enables switching between different AI models with minimal code changes.

### 4. Extraction Logic

Extraction code is organized into:
- Extractors - Field-specific extraction logic
- Processors - Document type-specific processing
- Validators - Validation of extracted data

This separation enables flexible composition of extraction pipelines.

### 5. Tests

Tests are organized by type:
- Unit tests - Testing individual components
- Integration tests - Testing component interactions
- Resources - Test data and fixtures

All code should have corresponding tests.

### 6. Infrastructure as Code

The `template.yaml` file defines all AWS resources using CloudFormation/SAM:
- Lambda functions
- API Gateway
- DynamoDB tables
- S3 buckets
- IAM roles and policies

This ensures infrastructure is versioned alongside code.

## Version Management

Each component maintains its own version following semantic versioning (X.Y.Z):

```python
# In __init__.py files:
__version__ = "1.0.0"  # MAJOR.MINOR.PATCH
```

The main project version is defined in `pyproject.toml`:

```toml
[tool.poetry]
name = "ai-processors"
version = "1.0.0"
description = "AI Document Processing System"
```

---
➡️ [Next: Module Development](./03-module-development.md)  
⬅️ [Back: Core Principles](./01-core-principles.md)