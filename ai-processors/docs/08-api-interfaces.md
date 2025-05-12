# API Interfaces

**Version**: 1.0.0

## Overview

This document describes the API interfaces used within the AI Processors system. The APIs provide a standardized way for components to communicate and for external systems to integrate with the document processing functionality. The system follows RESTful API principles and uses API Gateway for request routing and management.

## Key Principles

1. **RESTful Design**: Follow RESTful principles for consistent resource-based APIs
2. **Versioning**: Include API version in the URI path
3. **Authentication**: Require authentication for all endpoints
4. **Documentation**: Document all endpoints with OpenAPI specification
5. **Validation**: Validate request data against schemas
6. **Error Handling**: Provide standardized error responses
7. **Pagination**: Support pagination for collection resources
8. **HATEOAS**: Include hypermedia links for resource discovery

## API Framework

The system uses AWS API Gateway with Lambda integrations for implementing API endpoints:

```python
from typing import Dict, Any, Optional, List, Union
from fastapi import FastAPI, Depends, HTTPException, status, Request, Response
from fastapi.security import OAuth2PasswordBearer
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import logging
import json
import time

# Configure logging
logger = logging.getLogger("api")

# Create FastAPI app
app = FastAPI(
    title="AI Processors API",
    description="API for document processing with AI",
    version="1.0.0"
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Updated in deployment with actual origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Setup OAuth2 password bearer authentication
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token")

# Performance monitoring middleware
@app.middleware("http")
async def add_process_time_header(request: Request, call_next):
    """Add processing time to response headers."""
    start_time = time.time()
    response = await call_next(request)
    process_time = time.time() - start_time
    response.headers["X-Process-Time"] = str(process_time)
    return response

# Logging middleware
@app.middleware("http")
async def log_requests(request: Request, call_next):
    """Log all API requests."""
    # Generate request ID
    request_id = str(uuid.uuid4())
    
    # Log request
    logger.info(f"Request {request_id}: {request.method} {request.url.path} Started")
    
    # Process request
    start_time = time.time()
    response = await call_next(request)
    process_time = time.time() - start_time
    
    # Log response
    logger.info(f"Request {request_id}: {request.method} {request.url.path} Completed - Status: {response.status_code}, Time: {process_time:.4f}s")
    
    # Add request ID to response headers
    response.headers["X-Request-ID"] = request_id
    
    return response

# Standard error model
class ErrorResponse(BaseModel):
    status_code: int
    message: str
    details: Optional[Any] = None
    request_id: str

# Standard error handler
@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    """Handle HTTP exceptions with standard format."""
    request_id = request.headers.get("X-Request-ID", str(uuid.uuid4()))
    
    error_response = ErrorResponse(
        status_code=exc.status_code,
        message=exc.detail,
        details=exc.kwargs.get("details") if hasattr(exc, "kwargs") else None,
        request_id=request_id
    )
    
    logger.error(f"Request {request_id}: {request.method} {request.url.path} - Error: {exc.status_code} {exc.detail}")
    
    return JSONResponse(
        status_code=exc.status_code,
        content=error_response.dict(),
        headers=exc.headers
    )
```

## Authentication and Authorization

The system uses JWT-based authentication with API keys for service-to-service communication:

```python
from typing import Dict, Optional, List
from fastapi import Depends, HTTPException, status, Security
from fastapi.security import OAuth2PasswordBearer, APIKeyHeader
from jose import JWTError, jwt
from pydantic import BaseModel
import time

# API key authentication for services
api_key_header = APIKeyHeader(name="X-API-Key", auto_error=False)

# OAuth2 for user authentication
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token", auto_error=False)

# JWT configuration (loaded from config)
JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "secret")
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_MINUTES = 60

class TokenData(BaseModel):
    """Token data extracted from JWT."""
    sub: str
    exp: int
    roles: List[str] = []
    permissions: List[str] = []

async def get_api_key(api_key: str = Security(api_key_header)) -> Optional[str]:
    """Validate API key and return service identity."""
    if api_key is None:
        return None
    
    # Validate API key (example implementation)
    service_id = await validate_api_key(api_key)
    if not service_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid API key",
            headers={"WWW-Authenticate": "ApiKey"},
        )
    
    return service_id

async def validate_api_key(api_key: str) -> Optional[str]:
    """Validate API key against stored keys."""
    # Implementation would check against stored API keys
    # This is a placeholder
    return "service-id" if api_key == "valid-key" else None

async def get_token_data(token: str = Depends(oauth2_scheme)) -> Optional[TokenData]:
    """Decode and validate JWT token."""
    if token is None:
        return None
    
    try:
        payload = jwt.decode(token, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])
        token_data = TokenData(
            sub=payload.get("sub"),
            exp=payload.get("exp"),
            roles=payload.get("roles", []),
            permissions=payload.get("permissions", [])
        )
        
        # Check expiration
        if token_data.exp < time.time():
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Token expired",
                headers={"WWW-Authenticate": "Bearer"},
            )
        
        return token_data
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token",
            headers={"WWW-Authenticate": "Bearer"},
        )

async def get_current_identity(
    token_data: Optional[TokenData] = Depends(get_token_data),
    service_id: Optional[str] = Depends(get_api_key)
) -> Dict[str, Any]:
    """Get identity from either JWT token or API key."""
    # Check for service authentication first
    if service_id:
        return {
            "type": "service",
            "id": service_id,
            "permissions": ["service:*"]  # Services typically have broad permissions
        }
    
    # Then check for user authentication
    if token_data:
        return {
            "type": "user",
            "id": token_data.sub,
            "roles": token_data.roles,
            "permissions": token_data.permissions
        }
    
    # No authentication provided
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Authentication required",
        headers={"WWW-Authenticate": "Bearer or ApiKey"},
    )

def has_permission(required_permission: str):
    """Dependency for checking if identity has specific permission."""
    async def check_permission(identity: Dict[str, Any] = Depends(get_current_identity)):
        permissions = identity.get("permissions", [])
        
        # Check for exact match, wildcard match, or admin permission
        if (required_permission in permissions or 
            "admin:*" in permissions or 
            any(p.endswith(":*") and required_permission.startswith(p[:-1]) for p in permissions)):
            return identity
        
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Permission denied: {required_permission} required"
        )
    
    return check_permission
```

## API Endpoints

### Document Processing API

```python
from fastapi import APIRouter, Depends, HTTPException, status, File, UploadFile
from typing import List, Optional
import uuid

from ..models.document import Document, DocumentStatus
from ..models.processing_job import ProcessingJob, JobStatus
from ..services.document_service import DocumentService
from ..services.processing_service import ProcessingService
from ..auth.dependencies import get_current_identity, has_permission

# Create router
router = APIRouter(prefix="/v1/documents", tags=["Documents"])

# Service dependencies
def get_document_service():
    return DocumentService()

def get_processing_service():
    return ProcessingService()

# Document endpoints
@router.post("/", response_model=Document, status_code=status.HTTP_201_CREATED)
async def upload_document(
    file: UploadFile = File(...),
    document_type: Optional[str] = None,
    client_id: Optional[str] = None,
    project_id: Optional[str] = None,
    metadata: Optional[dict] = None,
    document_service: DocumentService = Depends(get_document_service),
    identity: dict = Depends(has_permission("documents:upload"))
):
    """Upload a document for processing."""
    try:
        # Read file content
        content = await file.read()
        
        # Upload document
        document = await document_service.upload_document(
            content=content,
            filename=file.filename,
            content_type=file.content_type,
            document_type=document_type,
            client_id=client_id,
            project_id=project_id,
            metadata=metadata or {},
            uploaded_by=identity["id"]
        )
        
        return document
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to upload document: {str(e)}"
        )

@router.get("/", response_model=List[Document])
async def list_documents(
    client_id: Optional[str] = None,
    project_id: Optional[str] = None,
    document_type: Optional[str] = None,
    status: Optional[str] = None,
    skip: int = 0,
    limit: int = 100,
    document_service: DocumentService = Depends(get_document_service),
    identity: dict = Depends(has_permission("documents:list"))
):
    """List documents with optional filtering."""
    try:
        # Build filter params
        filters = {}
        if client_id:
            filters["client_id"] = client_id
        if project_id:
            filters["project_id"] = project_id
        if document_type:
            filters["document_type"] = document_type
        if status:
            filters["status"] = status
        
        # Get documents
        documents = await document_service.list_documents(
            filters=filters,
            skip=skip,
            limit=limit
        )
        
        return documents
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to list documents: {str(e)}"
        )

@router.get("/{document_id}", response_model=Document)
async def get_document(
    document_id: str,
    document_service: DocumentService = Depends(get_document_service),
    identity: dict = Depends(has_permission("documents:read"))
):
    """Get a specific document by ID."""
    document = await document_service.get_document(document_id)
    if not document:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Document with ID {document_id} not found"
        )
    return document

@router.post("/{document_id}/process", response_model=ProcessingJob)
async def process_document(
    document_id: str,
    template_id: Optional[str] = None,
    model_id: Optional[str] = None,
    priority: str = "normal",
    settings: Optional[dict] = None,
    document_service: DocumentService = Depends(get_document_service),
    processing_service: ProcessingService = Depends(get_processing_service),
    identity: dict = Depends(has_permission("documents:process"))
):
    """Process a document with AI extraction."""
    # Verify document exists
    document = await document_service.get_document(document_id)
    if not document:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Document with ID {document_id} not found"
        )
    
    try:
        # Create processing job
        job = await processing_service.create_job(
            document_ids=[document_id],
            job_type="document_extraction",
            extraction_template_id=template_id,
            model_id=model_id,
            priority=priority,
            settings=settings or {},
            client_id=document.client_id,
            project_id=document.project_id,
            user_id=identity["id"]
        )
        
        # Start processing asynchronously
        await processing_service.start_job(job.id)
        
        return job
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to process document: {str(e)}"
        )

@router.get("/{document_id}/download")
async def download_document(
    document_id: str,
    document_service: DocumentService = Depends(get_document_service),
    identity: dict = Depends(has_permission("documents:read"))
):
    """Download a document."""
    # Get document metadata
    document = await document_service.get_document(document_id)
    if not document:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Document with ID {document_id} not found"
        )
    
    try:
        # Get document content
        content, content_type = await document_service.get_document_content(document_id)
        
        # Return document content with appropriate headers
        return Response(
            content=content,
            media_type=content_type,
            headers={
                "Content-Disposition": f'attachment; filename="{document.filename}"'
            }
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to download document: {str(e)}"
        )

# Processing job endpoints
@router.get("/jobs/{job_id}", response_model=ProcessingJob)
async def get_processing_job(
    job_id: str,
    processing_service: ProcessingService = Depends(get_processing_service),
    identity: dict = Depends(has_permission("jobs:read"))
):
    """Get a processing job by ID."""
    job = await processing_service.get_job(job_id)
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Processing job with ID {job_id} not found"
        )
    return job

@router.post("/jobs/{job_id}/cancel", response_model=ProcessingJob)
async def cancel_processing_job(
    job_id: str,
    processing_service: ProcessingService = Depends(get_processing_service),
    identity: dict = Depends(has_permission("jobs:cancel"))
):
    """Cancel a processing job."""
    job = await processing_service.get_job(job_id)
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Processing job with ID {job_id} not found"
        )
    
    if job.status == JobStatus.COMPLETED or job.status == JobStatus.FAILED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot cancel job with status {job.status}"
        )
    
    updated_job = await processing_service.cancel_job(job_id)
    return updated_job
```

### Extraction Results API

```python
from fastapi import APIRouter, Depends, HTTPException, status
from typing import List, Optional, Dict, Any
import uuid

from ..models.extraction_result import ExtractionResult, ExtractionField
from ..services.extraction_service import ExtractionService
from ..auth.dependencies import get_current_identity, has_permission

# Create router
router = APIRouter(prefix="/v1/extraction", tags=["Extraction"])

# Service dependencies
def get_extraction_service():
    return ExtractionService()

# Extraction result endpoints
@router.get("/results/{result_id}", response_model=ExtractionResult)
async def get_extraction_result(
    result_id: str,
    extraction_service: ExtractionService = Depends(get_extraction_service),
    identity: dict = Depends(has_permission("extraction:read"))
):
    """Get extraction results by ID."""
    result = await extraction_service.get_result(result_id)
    if not result:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Extraction result with ID {result_id} not found"
        )
    return result

@router.get("/document/{document_id}/results", response_model=List[ExtractionResult])
async def get_document_results(
    document_id: str,
    extraction_service: ExtractionService = Depends(get_extraction_service),
    identity: dict = Depends(has_permission("extraction:read"))
):
    """Get all extraction results for a document."""
    results = await extraction_service.get_results_by_document(document_id)
    return results

@router.post("/results/{result_id}/verify", response_model=ExtractionResult)
async def verify_extraction_result(
    result_id: str,
    field_corrections: Dict[str, Any],
    extraction_service: ExtractionService = Depends(get_extraction_service),
    identity: dict = Depends(has_permission("extraction:verify"))
):
    """Verify and correct extraction results."""
    result = await extraction_service.get_result(result_id)
    if not result:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Extraction result with ID {result_id} not found"
        )
    
    try:
        # Apply corrections and mark as verified
        updated_result = await extraction_service.verify_result(
            result_id=result_id,
            corrections=field_corrections,
            verified_by=identity["id"]
        )
        
        return updated_result
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to verify extraction result: {str(e)}"
        )

@router.post("/results/{result_id}/feedback", response_model=Dict[str, Any])
async def provide_extraction_feedback(
    result_id: str,
    feedback: Dict[str, Any],
    extraction_service: ExtractionService = Depends(get_extraction_service),
    identity: dict = Depends(has_permission("extraction:feedback"))
):
    """Provide feedback on extraction quality for model improvement."""
    result = await extraction_service.get_result(result_id)
    if not result:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Extraction result with ID {result_id} not found"
        )
    
    try:
        # Record feedback
        feedback_result = await extraction_service.record_feedback(
            result_id=result_id,
            feedback=feedback,
            user_id=identity["id"]
        )
        
        return {"status": "success", "feedback_id": feedback_result.id}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to record feedback: {str(e)}"
        )
```

### AI Models API

```python
from fastapi import APIRouter, Depends, HTTPException, status
from typing import List, Optional, Dict, Any
import uuid

from ..models.ai_model import AIModel, ModelCapability, ModelProvider
from ..models.prompt_template import PromptTemplate, PromptType
from ..services.ai_service import AIServiceManager
from ..auth.dependencies import get_current_identity, has_permission

# Create router
router = APIRouter(prefix="/v1/ai", tags=["AI Models"])

# Service dependencies
def get_ai_service_manager():
    return AIServiceManager()

# AI model endpoints
@router.get("/models", response_model=List[AIModel])
async def list_models(
    provider: Optional[str] = None,
    capability: Optional[str] = None,
    active_only: bool = True,
    ai_service_manager: AIServiceManager = Depends(get_ai_service_manager),
    identity: dict = Depends(has_permission("ai:list_models"))
):
    """List available AI models with optional filtering."""
    # Build filter params
    filters = {}
    if provider:
        filters["provider"] = provider
    if capability:
        filters["capability"] = capability
    if active_only:
        filters["active"] = True
    
    try:
        models = await ai_service_manager.list_models(filters)
        return models
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to list models: {str(e)}"
        )

@router.get("/models/{model_id}", response_model=AIModel)
async def get_model(
    model_id: str,
    ai_service_manager: AIServiceManager = Depends(get_ai_service_manager),
    identity: dict = Depends(has_permission("ai:read_model"))
):
    """Get a specific AI model by ID."""
    model = await ai_service_manager.get_model(model_id)
    if not model:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Model with ID {model_id} not found"
        )
    return model

# Prompt template endpoints
@router.get("/templates", response_model=List[PromptTemplate])
async def list_templates(
    template_type: Optional[str] = None,
    ai_service_manager: AIServiceManager = Depends(get_ai_service_manager),
    identity: dict = Depends(has_permission("ai:list_templates"))
):
    """List available prompt templates with optional filtering."""
    filters = {}
    if template_type:
        filters["prompt_type"] = template_type
    
    try:
        templates = await ai_service_manager.list_templates(filters)
        return templates
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to list templates: {str(e)}"
        )

@router.get("/templates/{template_id}", response_model=PromptTemplate)
async def get_template(
    template_id: str,
    version: Optional[str] = None,
    ai_service_manager: AIServiceManager = Depends(get_ai_service_manager),
    identity: dict = Depends(has_permission("ai:read_template"))
):
    """Get a specific prompt template by ID."""
    template = await ai_service_manager.get_template(template_id, version)
    if not template:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Template with ID {template_id} not found"
        )
    return template

@router.post("/templates", response_model=PromptTemplate, status_code=status.HTTP_201_CREATED)
async def create_template(
    template: PromptTemplate,
    ai_service_manager: AIServiceManager = Depends(get_ai_service_manager),
    identity: dict = Depends(has_permission("ai:create_template"))
):
    """Create a new prompt template."""
    try:
        # Set owner
        template.owner_id = identity["id"]
        
        # Create template
        created_template = await ai_service_manager.create_template(template)
        return created_template
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create template: {str(e)}"
        )

@router.post("/templates/{template_id}/versions", response_model=PromptTemplate)
async def add_template_version(
    template_id: str,
    template_data: Dict[str, Any],
    ai_service_manager: AIServiceManager = Depends(get_ai_service_manager),
    identity: dict = Depends(has_permission("ai:update_template"))
):
    """Add a new version to an existing template."""
    template = await ai_service_manager.get_template(template_id)
    if not template:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Template with ID {template_id} not found"
        )
    
    try:
        # Extract version data
        template_text = template_data.get("template")
        version = template_data.get("version")
        comments = template_data.get("comments")
        
        if not template_text or not version:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Template text and version are required"
            )
        
        # Add version
        updated_template = await ai_service_manager.add_template_version(
            template_id=template_id,
            template_text=template_text,
            version=version,
            created_by=identity["id"],
            comments=comments
        )
        
        return updated_template
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to add template version: {str(e)}"
        )
```

## API Documentation

The system uses OpenAPI for API documentation:

```python
from fastapi import FastAPI
from fastapi.openapi.docs import get_swagger_ui_html, get_redoc_html
from fastapi.openapi.utils import get_openapi
from fastapi.responses import JSONResponse, HTMLResponse

# Configure custom OpenAPI documentation
def custom_openapi():
    if app.openapi_schema:
        return app.openapi_schema
    
    openapi_schema = get_openapi(
        title="AI Processors API",
        version="1.0.0",
        description="API for document processing with AI",
        routes=app.routes,
    )
    
    # Add security schemes
    openapi_schema["components"]["securitySchemes"] = {
        "bearer": {
            "type": "http",
            "scheme": "bearer",
            "bearerFormat": "JWT"
        },
        "apiKey": {
            "type": "apiKey",
            "in": "header",
            "name": "X-API-Key"
        }
    }
    
    # Apply security to all operations
    if "security" not in openapi_schema:
        openapi_schema["security"] = []
    
    openapi_schema["security"].append({"bearer": []})
    openapi_schema["security"].append({"apiKey": []})
    
    app.openapi_schema = openapi_schema
    return app.openapi_schema

app.openapi = custom_openapi

# Custom documentation endpoints with branding
@app.get("/docs", include_in_schema=False)
async def custom_swagger_ui_html():
    return get_swagger_ui_html(
        openapi_url=app.openapi_url,
        title=app.title + " - Swagger UI",
        swagger_js_url="https://cdn.jsdelivr.net/npm/swagger-ui-dist@3/swagger-ui-bundle.js",
        swagger_css_url="https://cdn.jsdelivr.net/npm/swagger-ui-dist@3/swagger-ui.css",
        swagger_favicon_url="/static/favicon.png"
    )

@app.get("/redoc", include_in_schema=False)
async def redoc_html():
    return get_redoc_html(
        openapi_url=app.openapi_url,
        title=app.title + " - ReDoc",
        redoc_js_url="https://cdn.jsdelivr.net/npm/redoc@next/bundles/redoc.standalone.js",
        redoc_favicon_url="/static/favicon.png"
    )
```

## Error Handling

The system uses standardized error responses:

```python
from fastapi import Request, status
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from typing import Dict, Any, List, Optional

# Error response model
class ErrorDetail:
    """Details about a specific error."""
    loc: List[str]
    msg: str
    type: str

class ErrorResponse:
    """Standard error response format."""
    status_code: int
    message: str
    details: Optional[List[ErrorDetail]] = None
    request_id: str

# Validation error handler
@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    """Handle validation errors with standard format."""
    request_id = request.headers.get("X-Request-ID", str(uuid.uuid4()))
    
    # Convert pydantic validation errors to ErrorDetail format
    details = []
    for error in exc.errors():
        details.append({
            "loc": error["loc"],
            "msg": error["msg"],
            "type": error["type"]
        })
    
    error_response = ErrorResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        message="Validation error",
        details=details,
        request_id=request_id
    )
    
    logger.error(f"Request {request_id}: {request.method} {request.url.path} - Validation Error")
    
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content=error_response.dict()
    )

# Generic error handler
@app.exception_handler(Exception)
async def generic_exception_handler(request: Request, exc: Exception):
    """Handle unexpected exceptions with standard format."""
    request_id = request.headers.get("X-Request-ID", str(uuid.uuid4()))
    
    # In production, don't expose internal error details
    is_debug = os.getenv("DEBUG", "false").lower() == "true"
    
    error_response = ErrorResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        message="An unexpected error occurred" if not is_debug else str(exc),
        details=None if not is_debug else {"type": type(exc).__name__},
        request_id=request_id
    )
    
    logger.exception(f"Request {request_id}: {request.method} {request.url.path} - Unexpected Error: {str(exc)}")
    
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content=error_response.dict()
    )
```

## API Gateway Integration

The system uses AWS API Gateway for routing and management:

```yaml
# serverless.yml
service: ai-processors-api

provider:
  name: aws
  runtime: python3.11
  region: ${opt:region, 'us-east-1'}
  stage: ${opt:stage, 'dev'}
  environment:
    STAGE: ${self:provider.stage}
    DYNAMODB_TABLE: ${self:service}-${self:provider.stage}
    S3_BUCKET: ${self:service}-documents-${self:provider.stage}
    JWT_SECRET_KEY: ${ssm:/ai-processors/${self:provider.stage}/jwt-secret}
  
  httpApi:
    cors: true
    authorizers:
      jwtAuthorizer:
        identitySource: $request.header.Authorization
        issuerUrl: ${ssm:/ai-processors/${self:provider.stage}/jwt-issuer}
        audience:
          - ${ssm:/ai-processors/${self:provider.stage}/jwt-audience}

functions:
  api:
    handler: api.handler
    events:
      - httpApi:
          path: /api/{proxy+}
          method: any
          authorizer:
            name: jwtAuthorizer
      - httpApi:
          path: /docs
          method: get
      - httpApi:
          path: /redoc
          method: get
      - httpApi:
          path: /openapi.json
          method: get

  process_document:
    handler: handlers/documents.process_document
    events:
      - sqs:
          arn: !GetAtt ProcessingQueue.Arn
          batchSize: 1

resources:
  Resources:
    # DynamoDB tables
    DocumentsTable:
      Type: AWS::DynamoDB::Table
      Properties:
        TableName: ${self:provider.environment.DYNAMODB_TABLE}-documents
        BillingMode: PAY_PER_REQUEST
        AttributeDefinitions:
          - AttributeName: id
            AttributeType: S
        KeySchema:
          - AttributeName: id
            KeyType: HASH
    
    # SQS Queues
    ProcessingQueue:
      Type: AWS::SQS::Queue
      Properties:
        QueueName: ${self:service}-processing-${self:provider.stage}
        VisibilityTimeout: 300
        MessageRetentionPeriod: 1209600
    
    # S3 Buckets
    DocumentsBucket:
      Type: AWS::S3::Bucket
      Properties:
        BucketName: ${self:provider.environment.S3_BUCKET}
        CorsConfiguration:
          CorsRules:
            - AllowedHeaders:
                - '*'
              AllowedMethods:
                - GET
                - PUT
                - POST
                - DELETE
                - HEAD
              AllowedOrigins:
                - '*'
              MaxAge: 3000
```

## Request/Response Examples

### Document Upload

**Request:**
```http
POST /api/v1/documents HTTP/1.1
Host: api.example.com
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: multipart/form-data; boundary=----WebKitFormBoundary7MA4YWxkTrZu0gW

------WebKitFormBoundary7MA4YWxkTrZu0gW
Content-Disposition: form-data; name="file"; filename="lab_results.pdf"
Content-Type: application/pdf

[PDF BINARY DATA]
------WebKitFormBoundary7MA4YWxkTrZu0gW
Content-Disposition: form-data; name="document_type"

lab_results
------WebKitFormBoundary7MA4YWxkTrZu0gW
Content-Disposition: form-data; name="client_id"

client-123
------WebKitFormBoundary7MA4YWxkTrZu0gW
Content-Disposition: form-data; name="metadata"

{"batch": "12345", "priority": "high"}
------WebKitFormBoundary7MA4YWxkTrZu0gW--
```

**Response:**
```json
{
  "id": "doc-678910",
  "filename": "lab_results.pdf",
  "document_type": "lab_results",
  "mime_type": "application/pdf",
  "status": "pending",
  "storage_location": "s3://ai-processors-documents-dev/doc-678910",
  "file_size": 1245678,
  "page_count": 3,
  "client_id": "client-123",
  "uploaded_by": "user-456",
  "metadata": {
    "batch": "12345",
    "priority": "high"
  },
  "created_at": "2023-10-15T14:32:10Z",
  "updated_at": "2023-10-15T14:32:10Z",
  "version": "1.0.0"
}
```

### Process Document

**Request:**
```http
POST /api/v1/documents/doc-678910/process HTTP/1.1
Host: api.example.com
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json

{
  "template_id": "template-789",
  "model_id": "model-456",
  "priority": "high",
  "settings": {
    "confidence_threshold": 0.7,
    "extract_tables": true
  }
}
```

**Response:**
```json
{
  "id": "job-12345",
  "job_type": "document_extraction",
  "status": "pending",
  "priority": "high",
  "document_ids": ["doc-678910"],
  "extraction_template_id": "template-789",
  "model_id": "model-456",
  "settings": {
    "confidence_threshold": 0.7,
    "extract_tables": true
  },
  "client_id": "client-123",
  "user_id": "user-456",
  "created_at": "2023-10-15T14:35:22Z",
  "updated_at": "2023-10-15T14:35:22Z",
  "version": "1.0.0"
}
```

### Get Extraction Results

**Request:**
```http
GET /api/v1/extraction/document/doc-678910/results HTTP/1.1
Host: api.example.com
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Response:**
```json
[
  {
    "id": "result-5678",
    "job_id": "job-12345",
    "document_id": "doc-678910",
    "fields": [
      {
        "name": "patient_name",
        "value": "John Doe",
        "confidence": 0.98,
        "page_number": 1,
        "verified": false
      },
      {
        "name": "test_date",
        "value": "2023-10-01",
        "confidence": 0.95,
        "page_number": 1,
        "verified": false
      },
      {
        "name": "glucose_level",
        "value": 120,
        "confidence": 0.92,
        "page_number": 2,
        "verified": false
      }
    ],
    "model_id": "model-456",
    "extraction_template_id": "template-789",
    "processing_time": 3.45,
    "overall_confidence": 0.95,
    "verified": false,
    "created_at": "2023-10-15T14:36:10Z",
    "updated_at": "2023-10-15T14:36:10Z",
    "version": "1.0.0"
  }
]
```

### Verify Extraction Result

**Request:**
```http
POST /api/v1/extraction/results/result-5678/verify HTTP/1.1
Host: api.example.com
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json

{
  "patient_name": "John Doe",
  "test_date": "2023-10-01",
  "glucose_level": 125
}
```

**Response:**
```json
{
  "id": "result-5678",
  "job_id": "job-12345",
  "document_id": "doc-678910",
  "fields": [
    {
      "name": "patient_name",
      "value": "John Doe",
      "confidence": 0.98,
      "page_number": 1,
      "verified": true,
      "verified_by": "user-456",
      "verified_at": "2023-10-15T14:40:05Z"
    },
    {
      "name": "test_date",
      "value": "2023-10-01",
      "confidence": 0.95,
      "page_number": 1,
      "verified": true,
      "verified_by": "user-456",
      "verified_at": "2023-10-15T14:40:05Z"
    },
    {
      "name": "glucose_level",
      "value": 125,
      "confidence": 0.92,
      "page_number": 2,
      "verified": true,
      "verified_by": "user-456",
      "verified_at": "2023-10-15T14:40:05Z",
      "original_value": 120
    }
  ],
  "model_id": "model-456",
  "extraction_template_id": "template-789",
  "processing_time": 3.45,
  "overall_confidence": 0.95,
  "verified": true,
  "verified_by": "user-456",
  "verified_at": "2023-10-15T14:40:05Z",
  "created_at": "2023-10-15T14:36:10Z",
  "updated_at": "2023-10-15T14:40:05Z",
  "version": "1.0.0"
}
```

## Testing

The system includes comprehensive API testing:

```python
from fastapi.testclient import TestClient
import pytest
import jwt
import time
from unittest.mock import patch

from app.api import app
from app.models.document import Document, DocumentStatus
from app.models.processing_job import ProcessingJob, JobStatus

# Setup test client
client = TestClient(app)

# Helper to create test JWT
def create_test_token(sub="test-user", roles=None, permissions=None):
    """Create a test JWT token."""
    payload = {
        "sub": sub,
        "exp": int(time.time()) + 3600,
        "roles": roles or [],
        "permissions": permissions or []
    }
    return jwt.encode(payload, "test-secret", algorithm="HS256")

# Mock services
@pytest.fixture
def mock_document_service():
    """Mock document service."""
    with patch("app.api.routes.documents.get_document_service") as mock:
        # Setup mock service methods
        service = mock.return_value
        
        # Mock upload_document
        service.upload_document.return_value = Document(
            id="doc-123",
            filename="test.pdf",
            document_type="lab_results",
            mime_type="application/pdf",
            status=DocumentStatus.PENDING,
            storage_location="s3://test-bucket/doc-123",
            file_size=1024
        )
        
        # Mock list_documents
        service.list_documents.return_value = [
            Document(
                id="doc-123",
                filename="test.pdf",
                document_type="lab_results",
                mime_type="application/pdf",
                status=DocumentStatus.PENDING,
                storage_location="s3://test-bucket/doc-123",
                file_size=1024
            )
        ]
        
        # Mock get_document
        service.get_document.return_value = Document(
            id="doc-123",
            filename="test.pdf",
            document_type="lab_results",
            mime_type="application/pdf",
            status=DocumentStatus.PENDING,
            storage_location="s3://test-bucket/doc-123",
            file_size=1024
        )
        
        yield service

@pytest.fixture
def mock_processing_service():
    """Mock processing service."""
    with patch("app.api.routes.documents.get_processing_service") as mock:
        # Setup mock service methods
        service = mock.return_value
        
        # Mock create_job
        service.create_job.return_value = ProcessingJob(
            id="job-123",
            job_type="document_extraction",
            status=JobStatus.PENDING,
            document_ids=["doc-123"]
        )
        
        # Mock start_job
        service.start_job.return_value = None
        
        yield service

# Test document endpoints
def test_upload_document(mock_document_service):
    """Test document upload endpoint."""
    # Create test token with upload permission
    token = create_test_token(permissions=["documents:upload"])
    
    # Create test request
    with open("tests/resources/test.pdf", "rb") as f:
        response = client.post(
            "/api/v1/documents",
            headers={"Authorization": f"Bearer {token}"},
            files={"file": ("test.pdf", f, "application/pdf")},
            data={
                "document_type": "lab_results",
                "client_id": "client-123"
            }
        )
    
    # Check response
    assert response.status_code == 201
    assert response.json()["id"] == "doc-123"
    assert response.json()["filename"] == "test.pdf"
    assert response.json()["document_type"] == "lab_results"
    
    # Verify service call
    mock_document_service.upload_document.assert_called_once()

def test_list_documents(mock_document_service):
    """Test document listing endpoint."""
    # Create test token with list permission
    token = create_test_token(permissions=["documents:list"])
    
    # Create test request
    response = client.get(
        "/api/v1/documents",
        headers={"Authorization": f"Bearer {token}"}
    )
    
    # Check response
    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["id"] == "doc-123"
    
    # Verify service call
    mock_document_service.list_documents.assert_called_once_with(
        filters={},
        skip=0,
        limit=100
    )

def test_process_document(mock_document_service, mock_processing_service):
    """Test document processing endpoint."""
    # Create test token with process permission
    token = create_test_token(permissions=["documents:process"])
    
    # Create test request
    response = client.post(
        "/api/v1/documents/doc-123/process",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "template_id": "template-456",
            "model_id": "model-789",
            "priority": "high"
        }
    )
    
    # Check response
    assert response.status_code == 200
    assert response.json()["id"] == "job-123"
    assert response.json()["job_type"] == "document_extraction"
    assert response.json()["status"] == "pending"
    assert response.json()["document_ids"] == ["doc-123"]
    
    # Verify service calls
    mock_document_service.get_document.assert_called_once_with("doc-123")
    mock_processing_service.create_job.assert_called_once()
    mock_processing_service.start_job.assert_called_once_with("job-123")
```

## Security Best Practices

1. **Authentication**:
   - Use JWT for user authentication
   - Implement token expiration and refresh
   - Use API keys for service-to-service communication
   - Implement rate limiting for API endpoints

2. **Authorization**:
   - Implement role-based and permission-based access control
   - Validate permissions for all API operations
   - Follow principle of least privilege

3. **Data Protection**:
   - Encrypt sensitive data in transit (HTTPS)
   - Implement field-level encryption for sensitive data
   - Sanitize and validate all input data
   - Implement proper error handling to avoid information leakage

4. **API Security**:
   - Use CORS to control cross-origin requests
   - Implement request ID tracking for all API calls
   - Log all security-related events
   - Implement API throttling to prevent abuse

5. **Infrastructure Security**:
   - Use IAM roles for Lambda execution
   - Implement least-privilege IAM policies
   - Configure API Gateway with WAF for additional protection
   - Use VPC for internal services when applicable

## References

1. [FastAPI Documentation](https://fastapi.tiangolo.com/)
2. [AWS API Gateway Developer Guide](https://docs.aws.amazon.com/apigateway/latest/developerguide/welcome.html)
3. [JWT Authentication Best Practices](https://auth0.com/blog/a-look-at-the-latest-draft-for-jwt-bcp/)
4. [RESTful API Design Best Practices](https://docs.microsoft.com/en-us/azure/architecture/best-practices/api-design)
5. [OpenAPI Specification](https://spec.openapis.org/oas/latest.html)
6. [AWS Lambda Best Practices](https://docs.aws.amazon.com/lambda/latest/dg/best-practices.html)
7. [Security Best Practices for API Gateway](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html)