# API Documentation

**Version**: 1.0.0

## Overview

This document describes the API documentation approach for the AI Processors system. API documentation is crucial for developers to understand how to interact with the system's APIs, both for internal development and external integration. The system uses OpenAPI (formerly Swagger) for API documentation and provides both machine-readable specifications and human-readable documentation.

## Key Principles

1. **API-First Development**: Document APIs before implementation
2. **OpenAPI Specification**: Use OpenAPI for standardized documentation
3. **Self-Documenting Code**: Generate documentation from code where possible
4. **Up-to-Date**: Ensure documentation stays synchronized with code
5. **Examples**: Include practical examples for all endpoints
6. **Versioning**: Document API versioning and changes
7. **Security**: Document authentication and authorization requirements

## OpenAPI Specification

The system uses the OpenAPI 3.0 specification to document its APIs:

```python
from fastapi import FastAPI, Depends
from fastapi.openapi.utils import get_openapi
from fastapi.openapi.docs import get_swagger_ui_html, get_redoc_html
from fastapi.responses import JSONResponse, HTMLResponse
import json
import os

# Create FastAPI app
app = FastAPI(
    title="AI Processors API",
    description="API for document processing with AI",
    version="1.0.0",
    docs_url=None,  # Disable default docs
    redoc_url=None  # Disable default redoc
)

# Custom OpenAPI schema
def custom_openapi():
    """Generate custom OpenAPI schema."""
    if app.openapi_schema:
        return app.openapi_schema
    
    openapi_schema = get_openapi(
        title=app.title,
        version=app.version,
        description=app.description,
        routes=app.routes,
    )
    
    # Add API servers for different environments
    openapi_schema["servers"] = [
        {"url": "https://api.aiprocessors.dev", "description": "Development server"},
        {"url": "https://api.aiprocessors.test", "description": "Test server"},
        {"url": "https://api.aiprocessors.com", "description": "Production server"}
    ]
    
    # Add security schemes
    openapi_schema["components"]["securitySchemes"] = {
        "BearerAuth": {
            "type": "http",
            "scheme": "bearer",
            "bearerFormat": "JWT",
            "description": "Enter JWT token with Bearer prefix"
        },
        "ApiKeyAuth": {
            "type": "apiKey",
            "in": "header",
            "name": "X-API-Key",
            "description": "API key for service-to-service authentication"
        }
    }
    
    # Apply security to all operations
    openapi_schema["security"] = [
        {"BearerAuth": []},
        {"ApiKeyAuth": []}
    ]
    
    # Add custom documentation info
    openapi_schema["info"]["contact"] = {
        "name": "AI Processors Support",
        "url": "https://aiprocessors.com/support",
        "email": "support@aiprocessors.com"
    }
    openapi_schema["info"]["license"] = {
        "name": "Proprietary",
        "url": "https://aiprocessors.com/license"
    }
    
    # Add tags with descriptions
    openapi_schema["tags"] = [
        {
            "name": "documents",
            "description": "Operations related to document management"
        },
        {
            "name": "processing",
            "description": "Operations related to document processing"
        },
        {
            "name": "templates",
            "description": "Operations related to extraction templates"
        },
        {
            "name": "models",
            "description": "Operations related to AI models"
        }
    ]
    
    app.openapi_schema = openapi_schema
    return app.openapi_schema

app.openapi = custom_openapi

# Custom Swagger UI route
@app.get("/docs", include_in_schema=False)
async def custom_swagger_ui_html():
    """Serve custom Swagger UI."""
    return get_swagger_ui_html(
        openapi_url="/openapi.json",
        title=f"{app.title} - Swagger UI",
        oauth2_redirect_url="/docs/oauth2-redirect",
        swagger_js_url="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-bundle.js",
        swagger_css_url="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui.css",
        swagger_favicon_url="/static/favicon.png"
    )

# Custom ReDoc route
@app.get("/redoc", include_in_schema=False)
async def custom_redoc_html():
    """Serve custom ReDoc."""
    return get_redoc_html(
        openapi_url="/openapi.json",
        title=f"{app.title} - ReDoc",
        redoc_js_url="https://cdn.jsdelivr.net/npm/redoc@next/bundles/redoc.standalone.js",
        redoc_favicon_url="/static/favicon.png"
    )

# OpenAPI schema route
@app.get("/openapi.json", include_in_schema=False)
async def get_openapi_schema():
    """Serve OpenAPI schema."""
    return JSONResponse(app.openapi())

# Write OpenAPI schema to file
def write_openapi_schema():
    """Write OpenAPI schema to file."""
    schema = app.openapi()
    output_dir = "docs/api/generated"
    
    os.makedirs(output_dir, exist_ok=True)
    
    # Write JSON schema
    with open(f"{output_dir}/openapi.json", "w") as f:
        json.dump(schema, f, indent=2)
    
    # Write YAML schema
    try:
        import yaml
        with open(f"{output_dir}/openapi.yaml", "w") as f:
            yaml.dump(schema, f, sort_keys=False)
    except ImportError:
        print("PyYAML not installed, skipping YAML output")
```

## Documentation for API Endpoints

API endpoints are documented using FastAPI's built-in documentation support:

```python
from fastapi import FastAPI, Path, Query, Body, HTTPException, status
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from enum import Enum
import uuid
from datetime import datetime

# Models for documentation
class DocumentType(str, Enum):
    """Document types."""
    LAB_RESULTS = "lab_results"
    CERTIFICATE_OF_ANALYSIS = "certificate_of_analysis"
    WAREHOUSE_RECEIVING = "warehouse_receiving"
    SHIPPING_DOCUMENT = "shipping_document"
    OTHER = "other"

class DocumentStatus(str, Enum):
    """Document status."""
    PENDING = "pending"
    PROCESSING = "processing"
    PROCESSED = "processed"
    FAILED = "failed"
    ARCHIVED = "archived"

class DocumentMetadata(BaseModel):
    """Document metadata."""
    client_id: Optional[str] = Field(None, description="Client ID")
    project_id: Optional[str] = Field(None, description="Project ID")
    properties: Dict[str, Any] = Field(default_factory=dict, description="Custom properties")
    
    class Config:
        schema_extra = {
            "example": {
                "client_id": "client-123",
                "project_id": "project-456",
                "properties": {
                    "priority": "high",
                    "department": "quality",
                    "batch_number": "BN12345"
                }
            }
        }

class DocumentCreate(BaseModel):
    """Document creation model."""
    filename: str = Field(..., description="Original filename")
    document_type: DocumentType = Field(..., description="Document type")
    metadata: Optional[DocumentMetadata] = Field(None, description="Document metadata")
    
    class Config:
        schema_extra = {
            "example": {
                "filename": "lab_results.pdf",
                "document_type": "lab_results",
                "metadata": {
                    "client_id": "client-123",
                    "project_id": "project-456",
                    "properties": {
                        "priority": "high",
                        "department": "quality",
                        "batch_number": "BN12345"
                    }
                }
            }
        }

class Document(BaseModel):
    """Document model."""
    id: str = Field(..., description="Document ID")
    filename: str = Field(..., description="Original filename")
    document_type: DocumentType = Field(..., description="Document type")
    mime_type: str = Field(..., description="MIME type")
    status: DocumentStatus = Field(..., description="Document status")
    storage_location: str = Field(..., description="Storage location URI")
    file_size: int = Field(..., description="File size in bytes")
    page_count: Optional[int] = Field(None, description="Number of pages")
    metadata: DocumentMetadata = Field(default_factory=DocumentMetadata, description="Document metadata")
    uploaded_by: str = Field(..., description="User ID who uploaded the document")
    created_at: datetime = Field(..., description="Creation timestamp")
    updated_at: datetime = Field(..., description="Last update timestamp")
    
    class Config:
        schema_extra = {
            "example": {
                "id": "doc-123456",
                "filename": "lab_results.pdf",
                "document_type": "lab_results",
                "mime_type": "application/pdf",
                "status": "pending",
                "storage_location": "s3://ai-processors-documents-dev/doc-123456",
                "file_size": 1245678,
                "page_count": 3,
                "metadata": {
                    "client_id": "client-123",
                    "project_id": "project-456",
                    "properties": {
                        "priority": "high",
                        "department": "quality",
                        "batch_number": "BN12345"
                    }
                },
                "uploaded_by": "user-789",
                "created_at": "2023-08-15T10:30:00Z",
                "updated_at": "2023-08-15T10:30:00Z"
            }
        }

# API endpoints with documentation
@app.get(
    "/api/v1/documents",
    response_model=List[Document],
    summary="List documents",
    description="Get a list of documents with optional filtering",
    tags=["documents"]
)
async def list_documents(
    client_id: Optional[str] = Query(None, description="Filter by client ID"),
    project_id: Optional[str] = Query(None, description="Filter by project ID"),
    document_type: Optional[DocumentType] = Query(None, description="Filter by document type"),
    status: Optional[DocumentStatus] = Query(None, description="Filter by status"),
    created_after: Optional[datetime] = Query(None, description="Filter by creation date"),
    skip: int = Query(0, description="Skip first N documents", ge=0),
    limit: int = Query(100, description="Limit to N documents", ge=1, le=1000)
):
    """
    Get a list of documents with optional filtering.
    
    This endpoint supports filtering by various criteria and pagination with skip/limit parameters.
    
    Examples:
    - Get all documents: `/api/v1/documents`
    - Get documents for a specific client: `/api/v1/documents?client_id=client-123`
    - Get pending lab result documents: `/api/v1/documents?document_type=lab_results&status=pending`
    """
    # Implementation details omitted for brevity
    pass

@app.post(
    "/api/v1/documents",
    response_model=Document,
    status_code=status.HTTP_201_CREATED,
    summary="Create document",
    description="Create a new document metadata record",
    tags=["documents"]
)
async def create_document(
    document: DocumentCreate = Body(..., description="Document to create")
):
    """
    Create a new document metadata record.
    
    This endpoint is used to create a document metadata record. The actual document 
    content needs to be uploaded separately using the presigned URL returned by this 
    endpoint.
    
    Note that this doesn't upload the actual document, only creates the metadata record.
    Use the returned `upload_url` to upload the document content.
    """
    # Implementation details omitted for brevity
    pass

@app.get(
    "/api/v1/documents/{document_id}",
    response_model=Document,
    summary="Get document",
    description="Get a specific document by ID",
    tags=["documents"]
)
async def get_document(
    document_id: str = Path(..., description="Document ID")
):
    """
    Get a specific document by ID.
    
    Returns detailed information about a document including its metadata,
    status, and storage location.
    """
    # Implementation details omitted for brevity
    pass

@app.delete(
    "/api/v1/documents/{document_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete document",
    description="Delete a specific document by ID",
    tags=["documents"]
)
async def delete_document(
    document_id: str = Path(..., description="Document ID")
):
    """
    Delete a specific document by ID.
    
    This will delete both the document metadata and the actual document content.
    This operation cannot be undone.
    
    Returns 204 No Content on success.
    """
    # Implementation details omitted for brevity
    pass
```

## Document Route Documentation

Routes are documented in a separate file for clarity and organization:

```markdown
# API Routes Documentation

## Documents API

### GET /api/v1/documents

**List documents with optional filtering**

Get a list of documents with optional filtering and pagination.

#### Query Parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| client_id | string | Filter by client ID |
| project_id | string | Filter by project ID |
| document_type | string | Filter by document type (lab_results, certificate_of_analysis, warehouse_receiving, shipping_document, other) |
| status | string | Filter by status (pending, processing, processed, failed, archived) |
| created_after | string (ISO 8601 datetime) | Filter by creation date |
| skip | integer | Skip first N documents (default: 0) |
| limit | integer | Limit to N documents (default: 100, max: 1000) |

#### Response

```json
[
  {
    "id": "doc-123456",
    "filename": "lab_results.pdf",
    "document_type": "lab_results",
    "mime_type": "application/pdf",
    "status": "pending",
    "storage_location": "s3://ai-processors-documents-dev/doc-123456",
    "file_size": 1245678,
    "page_count": 3,
    "metadata": {
      "client_id": "client-123",
      "project_id": "project-456",
      "properties": {
        "priority": "high",
        "department": "quality",
        "batch_number": "BN12345"
      }
    },
    "uploaded_by": "user-789",
    "created_at": "2023-08-15T10:30:00Z",
    "updated_at": "2023-08-15T10:30:00Z"
  }
]
```

### POST /api/v1/documents

**Create a new document metadata record**

#### Request Body

```json
{
  "filename": "lab_results.pdf",
  "document_type": "lab_results",
  "metadata": {
    "client_id": "client-123",
    "project_id": "project-456",
    "properties": {
      "priority": "high",
      "department": "quality",
      "batch_number": "BN12345"
    }
  }
}
```

#### Response

```json
{
  "id": "doc-123456",
  "filename": "lab_results.pdf",
  "document_type": "lab_results",
  "mime_type": "application/pdf",
  "status": "pending",
  "storage_location": "s3://ai-processors-documents-dev/doc-123456",
  "file_size": 0,
  "page_count": null,
  "metadata": {
    "client_id": "client-123",
    "project_id": "project-456",
    "properties": {
      "priority": "high",
      "department": "quality",
      "batch_number": "BN12345"
    }
  },
  "uploaded_by": "user-789",
  "created_at": "2023-08-15T10:30:00Z",
  "updated_at": "2023-08-15T10:30:00Z",
  "upload_url": "https://ai-processors-documents-dev.s3.amazonaws.com/doc-123456?AWSAccessKeyId=..."
}
```

### GET /api/v1/documents/{document_id}

**Get a specific document by ID**

#### Path Parameters

| Parameter | Description |
|-----------|-------------|
| document_id | Document ID |

#### Response

```json
{
  "id": "doc-123456",
  "filename": "lab_results.pdf",
  "document_type": "lab_results",
  "mime_type": "application/pdf",
  "status": "pending",
  "storage_location": "s3://ai-processors-documents-dev/doc-123456",
  "file_size": 1245678,
  "page_count": 3,
  "metadata": {
    "client_id": "client-123",
    "project_id": "project-456",
    "properties": {
      "priority": "high",
      "department": "quality",
      "batch_number": "BN12345"
    }
  },
  "uploaded_by": "user-789",
  "created_at": "2023-08-15T10:30:00Z",
  "updated_at": "2023-08-15T10:30:00Z"
}
```

### DELETE /api/v1/documents/{document_id}

**Delete a specific document by ID**

#### Path Parameters

| Parameter | Description |
|-----------|-------------|
| document_id | Document ID |

#### Response

No content (204)
```

## API Versioning

API versioning is documented to help clients understand how to handle API changes:

```markdown
# API Versioning

## Version Strategy

The AI Processors API uses a URI-based versioning strategy. All API endpoints include the version in the path:

```
/api/v1/documents
```

The version number (`v1` in this example) indicates the API version.

## Versioning Rules

1. **Major Version Changes**: Incremented for breaking changes
   - URL path is updated with new version number (e.g., `/api/v2/documents`)
   - Previous versions remain available for a deprecation period

2. **Minor Version Changes**: Backward-compatible changes
   - New fields or endpoints added
   - No change to the URL path
   - Changes documented in release notes

3. **Patch Version Changes**: Bug fixes and non-functional changes
   - No change to the URL path or API contract
   - Changes documented in release notes

## Version Lifecycle

API versions follow this lifecycle:

1. **Active**: Fully supported and recommended for use
2. **Deprecated**: Still functional but not recommended for new integrations
3. **Sunset**: End-of-life announced with specific date
4. **Retired**: No longer available

## Deprecation Policy

When an API version is deprecated:

1. A minimum of 6 months notice will be provided before retirement
2. Deprecation notices will be included in API responses via headers
3. New features will not be added to deprecated versions
4. Only critical security and bug fixes will be applied

## Version Headers

The current API version is always included in the response headers:

```
X-API-Version: 1.2.3
```

Where `1` is the major version, `2` is the minor version, and `3` is the patch version.

## Maintaining Compatibility

For backward compatibility:

1. Existing fields will not be removed or renamed
2. Field types will not be changed in incompatible ways
3. New required fields will not be added without a new major version
4. Default behaviors will not change in breaking ways
```

## Error Documentation

API error responses are comprehensively documented:

```markdown
# API Error Documentation

## Error Response Format

All API errors follow a consistent format:

```json
{
  "error": {
    "code": "RESOURCE_NOT_FOUND",
    "message": "Document with ID 'doc-123' not found",
    "details": {
      "resource_type": "document",
      "resource_id": "doc-123"
    },
    "trace_id": "abcd1234-5678-efgh-9012-ijklmnopqrst",
    "status_code": 404
  }
}
```

## Error Fields

| Field | Description |
|-------|-------------|
| code | Error code for programmatic handling |
| message | Human-readable error message |
| details | Additional error details (varies by error type) |
| trace_id | Unique identifier for the error (for support reference) |
| status_code | HTTP status code |

## Common Error Codes

### Validation Errors (400)

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": {
      "fields": [
        {
          "field": "document_type",
          "message": "Value must be one of: lab_results, certificate_of_analysis, warehouse_receiving, shipping_document, other",
          "type": "enum"
        }
      ]
    },
    "trace_id": "abcd1234-5678-efgh-9012-ijklmnopqrst",
    "status_code": 400
  }
}
```

### Authentication Errors (401)

```json
{
  "error": {
    "code": "AUTHENTICATION_ERROR",
    "message": "Invalid or expired token",
    "details": {},
    "trace_id": "abcd1234-5678-efgh-9012-ijklmnopqrst",
    "status_code": 401
  }
}
```

### Authorization Errors (403)

```json
{
  "error": {
    "code": "AUTHORIZATION_ERROR",
    "message": "Not authorized to access this resource",
    "details": {
      "resource_type": "document",
      "permission": "documents:delete"
    },
    "trace_id": "abcd1234-5678-efgh-9012-ijklmnopqrst",
    "status_code": 403
  }
}
```

### Resource Not Found Errors (404)

```json
{
  "error": {
    "code": "RESOURCE_NOT_FOUND",
    "message": "Document with ID 'doc-123' not found",
    "details": {
      "resource_type": "document",
      "resource_id": "doc-123"
    },
    "trace_id": "abcd1234-5678-efgh-9012-ijklmnopqrst",
    "status_code": 404
  }
}
```

### Resource Conflict Errors (409)

```json
{
  "error": {
    "code": "RESOURCE_CONFLICT",
    "message": "Document with ID 'doc-123' already exists",
    "details": {
      "resource_type": "document",
      "resource_id": "doc-123"
    },
    "trace_id": "abcd1234-5678-efgh-9012-ijklmnopqrst",
    "status_code": 409
  }
}
```

### Service Errors (502)

```json
{
  "error": {
    "code": "SERVICE_ERROR",
    "message": "Failed to process document with AI service",
    "details": {
      "service_name": "ai_api",
      "operation": "process_document",
      "retriable": true
    },
    "trace_id": "abcd1234-5678-efgh-9012-ijklmnopqrst",
    "status_code": 502
  }
}
```

### Processing Errors (500)

```json
{
  "error": {
    "code": "PROCESSING_ERROR",
    "message": "Failed to process document",
    "details": {
      "document_id": "doc-123",
      "processing_stage": "document_extraction"
    },
    "trace_id": "abcd1234-5678-efgh-9012-ijklmnopqrst",
    "status_code": 500
  }
}
```

### System Errors (500)

```json
{
  "error": {
    "code": "SYSTEM_ERROR",
    "message": "An internal error occurred",
    "details": {
      "component": "document_repository"
    },
    "trace_id": "abcd1234-5678-efgh-9012-ijklmnopqrst",
    "status_code": 500
  }
}
```

## Error Handling Best Practices

When integrating with the AI Processors API, follow these error handling best practices:

1. **Check HTTP Status Code**: All errors will have a non-2xx status code
2. **Use Error Codes**: Handle errors programmatically using the `code` field
3. **Log Trace ID**: Always log the `trace_id` for troubleshooting
4. **Implement Retries**: Retry requests with errors marked `"retriable": true`
5. **Alert on 5xx Errors**: System errors (5xx) should trigger alerts

## Retry Strategy

For errors where `"retriable": true`, implement an exponential backoff retry strategy:

1. Start with a short delay (e.g., 1 second)
2. Double the delay for each retry
3. Add a small random amount of jitter to prevent thundering herd problems
4. Set a maximum number of retries (e.g., 3-5)
5. Set a maximum delay (e.g., 30 seconds)
```

## Authentication Documentation

The authentication and authorization requirements are documented:

```markdown
# API Authentication

## Authentication Methods

The AI Processors API supports two authentication methods:

1. **JWT Bearer Token** (for user authentication)
2. **API Key** (for service-to-service authentication)

## JWT Bearer Token Authentication

For user-based authentication, use JWT bearer tokens:

1. **Obtain Token**: Get a token from the authentication endpoint
2. **Include in Requests**: Add the token to the Authorization header

```http
POST /api/v1/auth/token
Content-Type: application/json

{
  "username": "user@example.com",
  "password": "your-password"
}
```

Response:

```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer",
  "expires_in": 3600
}
```

Use the token in subsequent requests:

```http
GET /api/v1/documents
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### Token Expiration and Refresh

Tokens expire after the time specified in `expires_in` (seconds). To get a new access token without re-authenticating, use the refresh token endpoint:

```http
POST /api/v1/auth/refresh
Content-Type: application/json
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

{}
```

Response:

```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer",
  "expires_in": 3600
}
```

## API Key Authentication

For service-to-service authentication, use API keys:

1. **Obtain API Key**: Generate an API key in the administration console
2. **Include in Requests**: Add the API key to the X-API-Key header

```http
GET /api/v1/documents
X-API-Key: api_key_12345abcdefg
```

### API Key Generation

API keys can be generated through the administration console or via the API:

```http
POST /api/v1/auth/apikeys
Content-Type: application/json
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

{
  "name": "Service XYZ Integration",
  "expires_in_days": 180
}
```

Response:

```json
{
  "id": "apikey_12345",
  "key": "api_key_12345abcdefg",
  "name": "Service XYZ Integration",
  "created_at": "2023-08-15T10:30:00Z",
  "expires_at": "2024-02-11T10:30:00Z"
}
```

### API Key Security

1. Store API keys securely
2. Never expose keys in client-side code
3. Set an expiration date for keys
4. Rotate keys regularly
5. Limit the permissions assigned to each key

## Authorization

The API uses a permission-based authorization model:

1. JWT tokens contain user permissions in the payload
2. API keys are assigned specific permissions
3. Each API endpoint requires specific permissions

### Permission Format

Permissions follow this format:

```
resource:action
```

Examples:
- `documents:read` - Read documents
- `documents:create` - Create documents
- `documents:delete` - Delete documents
- `processing:start` - Start document processing

### Wildcard Permissions

Wildcard permissions grant access to all actions on a resource:

```
documents:*
```

This grants permission to read, create, update, and delete documents.

### Permission Groups

Permissions are grouped into roles for easier management. Common roles include:

- **Reader**: Read-only access to resources
- **Editor**: Read and write access to resources
- **Administrator**: Full access to all resources
```

## API Client Documentation

Documentation for using the API from different client languages:

```markdown
# API Client Documentation

## Python Client

### Installation

```bash
pip install ai-processors-client
```

### Basic Usage

```python
from ai_processors import Client

# Initialize client with authentication
client = Client(api_key="your_api_key")

# List documents
documents = client.documents.list(document_type="lab_results", limit=10)
for doc in documents:
    print(f"Document {doc.id}: {doc.filename} - {doc.status}")

# Get a specific document
document = client.documents.get("doc-123456")
print(document.to_dict())

# Upload a document
with open("lab_results.pdf", "rb") as f:
    document = client.documents.upload(
        file=f,
        document_type="lab_results",
        metadata={
            "client_id": "client-123",
            "project_id": "project-456",
            "properties": {
                "priority": "high",
                "batch_number": "BN12345"
            }
        }
    )
print(f"Uploaded document ID: {document.id}")

# Process a document
processing_job = client.processing.start(
    document_id="doc-123456",
    template_id="template-789"
)
print(f"Processing job ID: {processing_job.id}")

# Check processing status
job_status = client.processing.get_status(processing_job.id)
print(f"Job status: {job_status.status}")

# Get processing results
if job_status.status == "completed":
    results = client.processing.get_results(processing_job.id)
    print(f"Extraction results: {results.fields}")
```

### Error Handling

```python
from ai_processors.exceptions import (
    APIError, ValidationError, AuthenticationError, 
    ResourceNotFoundError, ProcessingError
)

try:
    document = client.documents.get("non-existent-doc")
except ResourceNotFoundError as e:
    print(f"Document not found: {e}")
    print(f"Trace ID for support: {e.trace_id}")
except APIError as e:
    print(f"API error: {e}, Code: {e.code}, Status: {e.status_code}")
```

### Async Usage

```python
import asyncio
from ai_processors import AsyncClient

async def process_documents():
    client = AsyncClient(api_key="your_api_key")
    
    # Upload multiple documents concurrently
    files = ["doc1.pdf", "doc2.pdf", "doc3.pdf"]
    upload_tasks = []
    
    for file_path in files:
        with open(file_path, "rb") as f:
            task = client.documents.upload(
                file=f,
                document_type="lab_results"
            )
            upload_tasks.append(task)
    
    documents = await asyncio.gather(*upload_tasks)
    
    # Process documents concurrently
    process_tasks = []
    for doc in documents:
        task = client.processing.start(doc.id)
        process_tasks.append(task)
    
    jobs = await asyncio.gather(*process_tasks)
    
    # Wait for processing to complete
    await client.close()
    
    return documents, jobs

documents, jobs = asyncio.run(process_documents())
```

## JavaScript Client

### Installation

```bash
npm install ai-processors-client
```

### Basic Usage

```javascript
const { Client } = require('ai-processors-client');

// Initialize client with authentication
const client = new Client({ apiKey: 'your_api_key' });

// List documents
client.documents
  .list({ documentType: 'lab_results', limit: 10 })
  .then(documents => {
    documents.forEach(doc => {
      console.log(`Document ${doc.id}: ${doc.filename} - ${doc.status}`);
    });
  })
  .catch(error => {
    console.error('Error listing documents:', error);
  });

// Get a specific document
client.documents
  .get('doc-123456')
  .then(document => {
    console.log(document);
  })
  .catch(error => {
    console.error('Error getting document:', error);
  });

// Upload a document
const fs = require('fs');
const fileContent = fs.readFileSync('lab_results.pdf');

client.documents
  .upload({
    file: fileContent,
    filename: 'lab_results.pdf',
    documentType: 'lab_results',
    metadata: {
      clientId: 'client-123',
      projectId: 'project-456',
      properties: {
        priority: 'high',
        batchNumber: 'BN12345'
      }
    }
  })
  .then(document => {
    console.log(`Uploaded document ID: ${document.id}`);
  })
  .catch(error => {
    console.error('Error uploading document:', error);
  });

// Process a document
client.processing
  .start({
    documentId: 'doc-123456',
    templateId: 'template-789'
  })
  .then(processingJob => {
    console.log(`Processing job ID: ${processingJob.id}`);
    
    // Check processing status
    return client.processing.getStatus(processingJob.id);
  })
  .then(jobStatus => {
    console.log(`Job status: ${jobStatus.status}`);
    
    // Get processing results if completed
    if (jobStatus.status === 'completed') {
      return client.processing.getResults(jobStatus.jobId);
    }
  })
  .then(results => {
    if (results) {
      console.log(`Extraction results:`, results.fields);
    }
  })
  .catch(error => {
    console.error('Error in processing workflow:', error);
  });
```

### Error Handling

```javascript
client.documents
  .get('non-existent-doc')
  .then(document => {
    console.log(document);
  })
  .catch(error => {
    if (error.code === 'RESOURCE_NOT_FOUND') {
      console.error(`Document not found: ${error.message}`);
      console.error(`Trace ID for support: ${error.traceId}`);
    } else {
      console.error(`API error: ${error.message}, Code: ${error.code}, Status: ${error.statusCode}`);
    }
  });
```

### Async/Await Usage

```javascript
async function processDocuments() {
  const client = new Client({ apiKey: 'your_api_key' });
  
  try {
    // Upload multiple documents
    const filePaths = ['doc1.pdf', 'doc2.pdf', 'doc3.pdf'];
    const uploadPromises = filePaths.map(path => {
      const fileContent = fs.readFileSync(path);
      return client.documents.upload({
        file: fileContent,
        filename: path,
        documentType: 'lab_results'
      });
    });
    
    const documents = await Promise.all(uploadPromises);
    console.log(`Uploaded ${documents.length} documents`);
    
    // Process documents
    const processPromises = documents.map(doc => 
      client.processing.start({ documentId: doc.id })
    );
    
    const jobs = await Promise.all(processPromises);
    console.log(`Started ${jobs.length} processing jobs`);
    
    return { documents, jobs };
  } catch (error) {
    console.error('Error processing documents:', error);
    throw error;
  }
}

processDocuments()
  .then(result => {
    console.log('Processing complete');
  })
  .catch(error => {
    console.error('Processing failed:', error);
  });
```
```

## Documentation Maintenance

The process for maintaining API documentation is documented:

```markdown
# Documentation Maintenance

## Documentation Sources

The API documentation is generated from multiple sources:

1. **OpenAPI Specification**: Generated from code comments and schema
2. **Markdown Files**: Hand-written documentation for concepts and guides
3. **Examples**: Code examples for different programming languages

## Documentation Build Process

The build process combines these sources into a cohesive documentation site:

1. Generate OpenAPI schema from code
2. Convert Markdown files to HTML
3. Generate code examples from templates
4. Combine into a static documentation site

## Documentation Update Workflow

When making API changes:

1. Update code comments and models
2. Run documentation generator
3. Review generated OpenAPI schema
4. Update Markdown guides if needed
5. Update code examples
6. Test documentation for accuracy

## Documentation Versioning

Documentation is versioned alongside the API:

1. Each API version has its own documentation
2. Major versions have separate documentation sites
3. Minor versions update the same documentation site

## Documentation Testing

The documentation is tested for accuracy:

1. Validate OpenAPI schema
2. Test examples for correctness
3. Check links for validity
4. Verify against actual API behavior

## Documentation Deployment

Documentation is deployed as part of the CI/CD pipeline:

1. Build documentation on merge to main branch
2. Deploy to staging for review
3. Deploy to production on release
```

## Best Practices

1. **API-First Development**:
   - Design and document APIs before implementation
   - Review API contracts with stakeholders
   - Use the OpenAPI specification as the source of truth

2. **Self-Documenting Code**:
   - Use descriptive class and field names
   - Include comprehensive docstrings
   - Use type annotations for better schema generation

3. **Validation and Testing**:
   - Validate generated OpenAPI schema
   - Test documentation examples
   - Ensure documentation matches implementation

4. **Versioning and Changelog**:
   - Document API changes with each version
   - Maintain a changelog for API changes
   - Clearly document breaking changes

5. **Developer Experience**:
   - Provide clear examples for common tasks
   - Include practical use cases
   - Document error handling and edge cases

## References

1. [OpenAPI Specification](https://spec.openapis.org/oas/latest.html)
2. [FastAPI Documentation](https://fastapi.tiangolo.com/tutorial/schema-extra-example/)
3. [API Design Best Practices](https://docs.microsoft.com/en-us/azure/architecture/best-practices/api-design)
4. [API Documentation Best Practices](https://swagger.io/blog/api-documentation/best-practices-in-api-documentation/)
5. [JSON Schema](https://json-schema.org/understanding-json-schema/)