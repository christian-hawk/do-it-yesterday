# Error Handling

**Version**: 1.0.0

## Overview

This document describes the error handling approach for the AI Processors system. Proper error handling is crucial for providing a robust and maintainable system that gracefully handles failures while providing meaningful feedback to users and developers. The system uses a structured approach to error handling with standardized error responses, comprehensive logging, and monitoring.

## Key Principles

1. **Fail Fast**: Detect and surface errors as early as possible
2. **Standardized Errors**: Use consistent error structures throughout the system
3. **Informative Messages**: Provide clear, actionable error messages
4. **Security Awareness**: Avoid leaking sensitive information in error responses
5. **Logging**: Log all errors with appropriate context for debugging
6. **Recovery**: Implement graceful degradation and recovery strategies
7. **Domain-Specific Errors**: Use specialized error types for different domains

## Error Classification

The system classifies errors into the following categories:

1. **Validation Errors**: Invalid input or request parameters
2. **Authentication Errors**: Authentication failures
3. **Authorization Errors**: Permission or access denied
4. **Resource Errors**: Resource not found or conflict
5. **Service Errors**: External service or dependency failures 
6. **Processing Errors**: Failures during document or data processing
7. **System Errors**: Internal system or infrastructure failures

## Error Response Structure

All API endpoints return standardized error responses:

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

## Error Handling Implementation

### Custom Exception Classes

```python
from typing import Dict, Any, Optional, List
import uuid
import traceback

class AppError(Exception):
    """Base class for all application errors."""
    
    def __init__(
        self,
        code: str,
        message: str,
        details: Optional[Dict[str, Any]] = None,
        status_code: int = 500,
        cause: Optional[Exception] = None
    ):
        """
        Initialize application error.
        
        Args:
            code: Error code
            message: Error message
            details: Optional error details
            status_code: HTTP status code
            cause: Original exception that caused this error
        """
        self.code = code
        self.message = message
        self.details = details or {}
        self.status_code = status_code
        self.cause = cause
        self.trace_id = str(uuid.uuid4())
        
        super().__init__(message)
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert error to dictionary representation."""
        return {
            "error": {
                "code": self.code,
                "message": self.message,
                "details": self.details,
                "trace_id": self.trace_id,
                "status_code": self.status_code
            }
        }
    
    def __str__(self) -> str:
        """String representation of error."""
        return f"{self.code}: {self.message} (trace: {self.trace_id})"

# Validation Errors
class ValidationError(AppError):
    """Error for request validation failures."""
    
    def __init__(
        self,
        message: str,
        fields: List[Dict[str, Any]] = None,
        details: Optional[Dict[str, Any]] = None,
        cause: Optional[Exception] = None
    ):
        """
        Initialize validation error.
        
        Args:
            message: Error message
            fields: List of field validation errors
            details: Optional error details
            cause: Original exception that caused this error
        """
        error_details = details or {}
        if fields:
            error_details["fields"] = fields
        
        super().__init__(
            code="VALIDATION_ERROR",
            message=message,
            details=error_details,
            status_code=400,
            cause=cause
        )

# Authentication Errors
class AuthenticationError(AppError):
    """Error for authentication failures."""
    
    def __init__(
        self,
        message: str = "Authentication failed",
        details: Optional[Dict[str, Any]] = None,
        cause: Optional[Exception] = None
    ):
        """
        Initialize authentication error.
        
        Args:
            message: Error message
            details: Optional error details
            cause: Original exception that caused this error
        """
        super().__init__(
            code="AUTHENTICATION_ERROR",
            message=message,
            details=details,
            status_code=401,
            cause=cause
        )

# Authorization Errors
class AuthorizationError(AppError):
    """Error for authorization failures."""
    
    def __init__(
        self,
        message: str = "Not authorized to perform this action",
        resource_type: Optional[str] = None,
        resource_id: Optional[str] = None,
        permission: Optional[str] = None,
        details: Optional[Dict[str, Any]] = None,
        cause: Optional[Exception] = None
    ):
        """
        Initialize authorization error.
        
        Args:
            message: Error message
            resource_type: Type of resource being accessed
            resource_id: ID of resource being accessed
            permission: Permission required
            details: Optional error details
            cause: Original exception that caused this error
        """
        error_details = details or {}
        if resource_type:
            error_details["resource_type"] = resource_type
        if resource_id:
            error_details["resource_id"] = resource_id
        if permission:
            error_details["permission"] = permission
        
        super().__init__(
            code="AUTHORIZATION_ERROR",
            message=message,
            details=error_details,
            status_code=403,
            cause=cause
        )

# Resource Errors
class ResourceNotFoundError(AppError):
    """Error for resource not found."""
    
    def __init__(
        self,
        resource_type: str,
        resource_id: str,
        message: Optional[str] = None,
        details: Optional[Dict[str, Any]] = None,
        cause: Optional[Exception] = None
    ):
        """
        Initialize resource not found error.
        
        Args:
            resource_type: Type of resource
            resource_id: ID of resource
            message: Optional error message
            details: Optional error details
            cause: Original exception that caused this error
        """
        error_message = message or f"{resource_type.capitalize()} with ID '{resource_id}' not found"
        error_details = details or {}
        error_details["resource_type"] = resource_type
        error_details["resource_id"] = resource_id
        
        super().__init__(
            code="RESOURCE_NOT_FOUND",
            message=error_message,
            details=error_details,
            status_code=404,
            cause=cause
        )

class ResourceConflictError(AppError):
    """Error for resource conflicts."""
    
    def __init__(
        self,
        resource_type: str,
        resource_id: str,
        message: Optional[str] = None,
        details: Optional[Dict[str, Any]] = None,
        cause: Optional[Exception] = None
    ):
        """
        Initialize resource conflict error.
        
        Args:
            resource_type: Type of resource
            resource_id: ID of resource
            message: Optional error message
            details: Optional error details
            cause: Original exception that caused this error
        """
        error_message = message or f"{resource_type.capitalize()} with ID '{resource_id}' already exists"
        error_details = details or {}
        error_details["resource_type"] = resource_type
        error_details["resource_id"] = resource_id
        
        super().__init__(
            code="RESOURCE_CONFLICT",
            message=error_message,
            details=error_details,
            status_code=409,
            cause=cause
        )

# Service Errors
class ServiceError(AppError):
    """Error for external service failures."""
    
    def __init__(
        self,
        service_name: str,
        message: str,
        operation: Optional[str] = None,
        retriable: bool = False,
        details: Optional[Dict[str, Any]] = None,
        cause: Optional[Exception] = None
    ):
        """
        Initialize service error.
        
        Args:
            service_name: Name of the service
            message: Error message
            operation: Optional operation being performed
            retriable: Whether the operation can be retried
            details: Optional error details
            cause: Original exception that caused this error
        """
        error_details = details or {}
        error_details["service_name"] = service_name
        if operation:
            error_details["operation"] = operation
        error_details["retriable"] = retriable
        
        super().__init__(
            code="SERVICE_ERROR",
            message=message,
            details=error_details,
            status_code=502,
            cause=cause
        )

# Processing Errors
class ProcessingError(AppError):
    """Error for document or data processing failures."""
    
    def __init__(
        self,
        message: str,
        job_id: Optional[str] = None,
        document_id: Optional[str] = None,
        processing_stage: Optional[str] = None,
        details: Optional[Dict[str, Any]] = None,
        cause: Optional[Exception] = None
    ):
        """
        Initialize processing error.
        
        Args:
            message: Error message
            job_id: Optional processing job ID
            document_id: Optional document ID
            processing_stage: Optional processing stage
            details: Optional error details
            cause: Original exception that caused this error
        """
        error_details = details or {}
        if job_id:
            error_details["job_id"] = job_id
        if document_id:
            error_details["document_id"] = document_id
        if processing_stage:
            error_details["processing_stage"] = processing_stage
        
        super().__init__(
            code="PROCESSING_ERROR",
            message=message,
            details=error_details,
            status_code=500,
            cause=cause
        )

# System Errors
class SystemError(AppError):
    """Error for internal system failures."""
    
    def __init__(
        self,
        message: str,
        component: Optional[str] = None,
        details: Optional[Dict[str, Any]] = None,
        cause: Optional[Exception] = None
    ):
        """
        Initialize system error.
        
        Args:
            message: Error message
            component: Optional system component
            details: Optional error details
            cause: Original exception that caused this error
        """
        error_details = details or {}
        if component:
            error_details["component"] = component
        
        super().__init__(
            code="SYSTEM_ERROR",
            message=message,
            details=error_details,
            status_code=500,
            cause=cause
        )
```

### Error Handler Integration with FastAPI

```python
from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from typing import Union, List, Dict, Any
import traceback
import logging
import os

# Setup logging
logger = logging.getLogger("error_handler")

# Create FastAPI app
app = FastAPI()

# Error handlers
@app.exception_handler(AppError)
async def app_error_handler(request: Request, exc: AppError):
    """Handle application errors."""
    # Log error with trace ID for correlation
    log_error(request, exc)
    
    # Return standardized error response
    return JSONResponse(
        status_code=exc.status_code,
        content=exc.to_dict()
    )

@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: RequestValidationError):
    """Handle request validation errors."""
    # Convert validation errors to fields list
    fields = []
    for error in exc.errors():
        field = {
            "field": ".".join(str(loc) for loc in error["loc"] if loc != "body"),
            "type": error["type"],
            "message": error["msg"]
        }
        fields.append(field)
    
    # Create application error
    app_error = ValidationError(
        message="Request validation failed",
        fields=fields,
        cause=exc
    )
    
    # Log error
    log_error(request, app_error)
    
    # Return standardized error response
    return JSONResponse(
        status_code=app_error.status_code,
        content=app_error.to_dict()
    )

@app.exception_handler(Exception)
async def generic_error_handler(request: Request, exc: Exception):
    """Handle unexpected exceptions."""
    # Create application error
    app_error = SystemError(
        message="An unexpected error occurred",
        component="api",
        cause=exc
    )
    
    # Log error with stack trace
    log_error(request, app_error, include_stack_trace=True)
    
    # In production, don't include detailed error information
    is_debug = os.getenv("DEBUG", "false").lower() == "true"
    if not is_debug:
        app_error.message = "An unexpected error occurred"
        app_error.details = {}
    
    # Return standardized error response
    return JSONResponse(
        status_code=app_error.status_code,
        content=app_error.to_dict()
    )

def log_error(
    request: Request,
    error: AppError,
    include_stack_trace: bool = False
):
    """
    Log error with context.
    
    Args:
        request: HTTP request
        error: Application error
        include_stack_trace: Whether to include stack trace
    """
    # Build error context
    context = {
        "trace_id": error.trace_id,
        "method": request.method,
        "url": str(request.url),
        "client_ip": request.client.host if request.client else None,
        "error_code": error.code,
        "error_message": error.message,
        "status_code": error.status_code,
        "details": error.details
    }
    
    # Add original exception information if available
    if error.cause:
        context["cause"] = str(error.cause)
        context["cause_type"] = type(error.cause).__name__
    
    # Add stack trace if requested
    if include_stack_trace and error.cause:
        context["stack_trace"] = "".join(traceback.format_exception(
            type(error.cause), error.cause, error.cause.__traceback__
        ))
    
    # Log error with appropriate level
    if error.status_code >= 500:
        logger.error(f"Error: {error.code} - {error.message}", extra=context)
    else:
        logger.warning(f"Error: {error.code} - {error.message}", extra=context)
```

## Error Handling in Lambda Functions

For Lambda functions, error handling should be consistent with the API:

```python
import json
import logging
import traceback
from typing import Dict, Any, Callable, TypeVar, Optional
import os

# Setup logging
logger = logging.getLogger()
logger.setLevel(logging.INFO)

# Type variable for function return
T = TypeVar('T')

def lambda_error_handler(func: Callable[..., T]) -> Callable[..., Dict[str, Any]]:
    """
    Decorator for Lambda function error handling.
    
    Args:
        func: Lambda handler function
        
    Returns:
        Wrapped function with error handling
    """
    async def wrapper(event, context) -> Dict[str, Any]:
        """Wrap Lambda handler with error handling."""
        try:
            # Call original handler
            result = await func(event, context)
            return result
        except AppError as e:
            # Handle application error
            log_lambda_error(e, event, context)
            
            # Return error response
            return {
                "statusCode": e.status_code,
                "body": json.dumps(e.to_dict()),
                "headers": {
                    "Content-Type": "application/json"
                }
            }
        except Exception as e:
            # Handle unexpected exception
            app_error = SystemError(
                message="An unexpected error occurred",
                component="lambda",
                cause=e
            )
            
            # Log error with stack trace
            log_lambda_error(app_error, event, context, include_stack_trace=True)
            
            # In production, don't include detailed error information
            is_debug = os.getenv("DEBUG", "false").lower() == "true"
            if not is_debug:
                app_error.message = "An unexpected error occurred"
                app_error.details = {}
            
            # Return error response
            return {
                "statusCode": app_error.status_code,
                "body": json.dumps(app_error.to_dict()),
                "headers": {
                    "Content-Type": "application/json"
                }
            }
    
    return wrapper

def log_lambda_error(
    error: AppError,
    event: Dict[str, Any],
    context: Any,
    include_stack_trace: bool = False
):
    """
    Log Lambda error with context.
    
    Args:
        error: Application error
        event: Lambda event
        context: Lambda context
        include_stack_trace: Whether to include stack trace
    """
    # Build error context
    lambda_context = {
        "trace_id": error.trace_id,
        "function_name": context.function_name,
        "aws_request_id": context.aws_request_id,
        "error_code": error.code,
        "error_message": error.message,
        "status_code": error.status_code,
        "details": error.details
    }
    
    # Add event information (careful not to log sensitive data)
    # This is just an example - in practice, you'd want to sanitize the event
    if "resource" in event:
        lambda_context["resource"] = event["resource"]
    if "httpMethod" in event:
        lambda_context["http_method"] = event["httpMethod"]
    if "pathParameters" in event and event["pathParameters"]:
        lambda_context["path_parameters"] = event["pathParameters"]
    
    # Add original exception information if available
    if error.cause:
        lambda_context["cause"] = str(error.cause)
        lambda_context["cause_type"] = type(error.cause).__name__
    
    # Add stack trace if requested
    if include_stack_trace and error.cause:
        lambda_context["stack_trace"] = "".join(traceback.format_exception(
            type(error.cause), error.cause, error.cause.__traceback__
        ))
    
    # Log error with appropriate level
    if error.status_code >= 500:
        logger.error(f"Error: {error.code} - {error.message}", extra=lambda_context)
    else:
        logger.warning(f"Error: {error.code} - {error.message}", extra=lambda_context)

# Example Lambda handler with error handling
@lambda_error_handler
async def process_document(event, context):
    """Lambda handler for document processing."""
    try:
        # Extract document ID from event
        document_id = event["pathParameters"]["documentId"]
        
        # Get document
        document = await document_service.get_document(document_id)
        if not document:
            raise ResourceNotFoundError("document", document_id)
        
        # Process document
        result = await processing_service.process_document(document)
        
        # Return success response
        return {
            "statusCode": 200,
            "body": json.dumps({
                "document_id": document_id,
                "processing_result": result.to_dict()
            }),
            "headers": {
                "Content-Type": "application/json"
            }
        }
    except DocumentProcessingException as e:
        # Convert specific exception to application error
        raise ProcessingError(
            message=f"Failed to process document: {str(e)}",
            document_id=document_id,
            processing_stage="document_processing",
            cause=e
        )
```

## Error Handling in Services

Service-level error handling uses the same error classes:

```python
from typing import Dict, Any, Optional, List
import logging
import uuid

# Setup logging
logger = logging.getLogger("document_service")

class DocumentService:
    """Service for document management."""
    
    def __init__(self, repository, storage_client):
        """Initialize document service."""
        self.repository = repository
        self.storage_client = storage_client
    
    async def get_document(self, document_id: str):
        """
        Get document by ID.
        
        Args:
            document_id: Document ID
            
        Returns:
            Document if found
            
        Raises:
            ResourceNotFoundError: If document not found
        """
        try:
            # Get document from repository
            document = await self.repository.get(document_id)
            
            if not document:
                raise ResourceNotFoundError("document", document_id)
            
            return document
        except RepositoryException as e:
            # Convert repository exception to service error
            raise SystemError(
                message=f"Failed to retrieve document: {str(e)}",
                component="document_repository",
                cause=e
            )
    
    async def upload_document(
        self,
        content: bytes,
        filename: str,
        content_type: str,
        user_id: str,
        metadata: Optional[Dict[str, Any]] = None
    ):
        """
        Upload a new document.
        
        Args:
            content: Document content
            filename: Document filename
            content_type: Document MIME type
            user_id: ID of user uploading the document
            metadata: Optional document metadata
            
        Returns:
            Uploaded document
            
        Raises:
            ValidationError: If document validation fails
            ServiceError: If storage upload fails
            SystemError: If document creation fails
        """
        try:
            # Validate document
            self._validate_document(content, filename, content_type)
            
            # Generate document ID
            document_id = str(uuid.uuid4())
            
            # Upload to storage
            try:
                storage_location = await self.storage_client.upload_document(
                    document_id=document_id,
                    content=content,
                    content_type=content_type
                )
            except StorageException as e:
                # Convert storage exception to service error
                raise ServiceError(
                    service_name="storage",
                    message=f"Failed to upload document to storage: {str(e)}",
                    operation="upload_document",
                    retriable=True,
                    cause=e
                )
            
            # Create document record
            try:
                document = Document(
                    id=document_id,
                    filename=filename,
                    content_type=content_type,
                    storage_location=storage_location,
                    size=len(content),
                    uploaded_by=user_id,
                    metadata=metadata or {}
                )
                
                # Save document
                await self.repository.create(document)
                
                return document
            except RepositoryException as e:
                # Cleanup storage if document creation fails
                try:
                    await self.storage_client.delete_document(document_id)
                except Exception as cleanup_error:
                    logger.error(f"Failed to cleanup storage after document creation failure: {str(cleanup_error)}")
                
                # Convert repository exception to system error
                raise SystemError(
                    message=f"Failed to create document record: {str(e)}",
                    component="document_repository",
                    cause=e
                )
        except ValidationError:
            # Re-raise validation errors
            raise
        except ServiceError:
            # Re-raise service errors
            raise
        except SystemError:
            # Re-raise system errors
            raise
        except Exception as e:
            # Convert unexpected exceptions to system error
            raise SystemError(
                message=f"Unexpected error during document upload: {str(e)}",
                component="document_service",
                cause=e
            )
    
    def _validate_document(self, content: bytes, filename: str, content_type: str):
        """
        Validate document.
        
        Args:
            content: Document content
            filename: Document filename
            content_type: Document MIME type
            
        Raises:
            ValidationError: If validation fails
        """
        errors = []
        
        # Check content size
        max_size = 50 * 1024 * 1024  # 50 MB
        if len(content) > max_size:
            errors.append({
                "field": "content",
                "message": f"Document size exceeds maximum allowed ({max_size} bytes)"
            })
        
        # Check filename
        if not filename or len(filename) > 255:
            errors.append({
                "field": "filename",
                "message": "Filename is required and must be less than 255 characters"
            })
        
        # Check content type
        allowed_types = [
            "application/pdf",
            "image/jpeg",
            "image/png",
            "image/tiff",
            "application/msword",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        ]
        if content_type not in allowed_types:
            errors.append({
                "field": "content_type",
                "message": f"Content type '{content_type}' is not supported"
            })
        
        # Raise validation error if any errors found
        if errors:
            raise ValidationError(
                message="Document validation failed",
                fields=errors
            )
```

## Error Handling in Repositories

Repository-level error handling should convert storage errors to application errors:

```python
from typing import Dict, Any, Optional, List
import logging
import boto3
from boto3.dynamodb.conditions import Key
from botocore.exceptions import ClientError

# Setup logging
logger = logging.getLogger("document_repository")

class DocumentRepository:
    """Repository for document records."""
    
    def __init__(self, table_name: str):
        """Initialize document repository."""
        self.dynamodb = boto3.resource("dynamodb")
        self.table = self.dynamodb.Table(table_name)
    
    async def get(self, document_id: str):
        """
        Get document by ID.
        
        Args:
            document_id: Document ID
            
        Returns:
            Document if found, None otherwise
            
        Raises:
            SystemError: If DynamoDB operation fails
        """
        try:
            response = self.table.get_item(Key={"id": document_id})
            
            if "Item" not in response:
                return None
            
            return Document.from_dict(response["Item"])
        except ClientError as e:
            # Convert DynamoDB error to system error
            raise SystemError(
                message=f"Failed to get document from DynamoDB: {str(e)}",
                component="dynamodb",
                details={"error_code": e.response["Error"]["Code"]},
                cause=e
            )
    
    async def create(self, document: Document):
        """
        Create new document.
        
        Args:
            document: Document to create
            
        Returns:
            Created document
            
        Raises:
            ResourceConflictError: If document already exists
            SystemError: If DynamoDB operation fails
        """
        try:
            # Convert document to DynamoDB item
            item = document.to_dict()
            
            # Add condition to ensure item doesn't exist
            self.table.put_item(
                Item=item,
                ConditionExpression="attribute_not_exists(id)"
            )
            
            return document
        except ClientError as e:
            if e.response["Error"]["Code"] == "ConditionalCheckFailedException":
                # Document already exists
                raise ResourceConflictError("document", document.id)
            
            # Other DynamoDB error
            raise SystemError(
                message=f"Failed to create document in DynamoDB: {str(e)}",
                component="dynamodb",
                details={"error_code": e.response["Error"]["Code"]},
                cause=e
            )
```

## Error Handling in AI Services

AI service error handling should provide detailed error information:

```python
from typing import Dict, Any, Optional, List
import logging
import traceback
import time

# Setup logging
logger = logging.getLogger("ai_service")

class AIService:
    """Service for AI processing."""
    
    def __init__(self, client, model_selection_service):
        """Initialize AI service."""
        self.client = client
        self.model_selection = model_selection_service
    
    async def process_document(self, document_id: str, template_id: Optional[str] = None):
        """
        Process document with AI.
        
        Args:
            document_id: Document ID
            template_id: Optional template ID
            
        Returns:
            Processing result
            
        Raises:
            ResourceNotFoundError: If document or template not found
            ProcessingError: If processing fails
            ServiceError: If AI API call fails
        """
        try:
            # Get document
            document = await document_repository.get(document_id)
            if not document:
                raise ResourceNotFoundError("document", document_id)
            
            # Get template if specified
            template = None
            if template_id:
                template = await template_repository.get(template_id)
                if not template:
                    raise ResourceNotFoundError("template", template_id)
            
            # Select AI model
            model_info = await self.model_selection.select_model(
                document_type=document.document_type,
                template_id=template_id
            )
            
            # Download document content
            content = await storage_client.download_document(document_id)
            
            # Process document with AI
            try:
                start_time = time.time()
                result = await self.client.process_document(
                    content=content,
                    content_type=document.content_type,
                    model_id=model_info["model_id"],
                    template=template
                )
                processing_time = time.time() - start_time
                
                # Create processing result
                return ProcessingResult(
                    document_id=document_id,
                    template_id=template_id,
                    model_id=model_info["model_id"],
                    processing_time=processing_time,
                    result=result
                )
            except AIApiException as e:
                # Convert AI API exception to service error
                raise ServiceError(
                    service_name="ai_api",
                    message=f"AI API error: {str(e)}",
                    operation="process_document",
                    retriable=e.is_retriable,
                    details={
                        "model_id": model_info["model_id"],
                        "error_code": e.error_code
                    },
                    cause=e
                )
            except AIProcessingException as e:
                # Convert AI processing exception to processing error
                raise ProcessingError(
                    message=f"AI processing error: {str(e)}",
                    document_id=document_id,
                    processing_stage="ai_processing",
                    details={
                        "model_id": model_info["model_id"],
                        "error_type": e.error_type
                    },
                    cause=e
                )
        except ResourceNotFoundError:
            # Re-raise resource errors
            raise
        except ServiceError:
            # Re-raise service errors
            raise
        except ProcessingError:
            # Re-raise processing errors
            raise
        except Exception as e:
            # Convert unexpected exceptions to processing error
            raise ProcessingError(
                message=f"Unexpected error during document processing: {str(e)}",
                document_id=document_id,
                processing_stage="document_processing",
                cause=e
            )
```

## Retry Strategy

For retryable errors, the system implements a retry strategy:

```python
import asyncio
from typing import Callable, TypeVar, Any, Optional
import random
import logging

# Type variable for function return
T = TypeVar('T')

# Setup logging
logger = logging.getLogger("retry")

async def with_retry(
    func: Callable[..., T],
    max_retries: int = 3,
    base_delay: float = 1.0,
    max_delay: float = 10.0,
    retryable_exceptions: tuple = (ServiceError,),
    is_retryable: Optional[Callable[[Exception], bool]] = None
) -> T:
    """
    Execute function with retry for transient errors.
    
    Args:
        func: Function to execute
        max_retries: Maximum number of retries
        base_delay: Base delay between retries (in seconds)
        max_delay: Maximum delay between retries (in seconds)
        retryable_exceptions: Tuple of retryable exception types
        is_retryable: Optional function to determine if an exception is retryable
        
    Returns:
        Function result
        
    Raises:
        Exception: If all retries fail
    """
    retries = 0
    last_exception = None
    
    while retries <= max_retries:
        try:
            return await func()
        except Exception as e:
            last_exception = e
            
            # Check if exception is retryable
            retryable = False
            if isinstance(e, retryable_exceptions):
                if isinstance(e, ServiceError):
                    # Check retriable flag
                    retryable = e.details.get("retriable", False)
                else:
                    retryable = True
            
            # Use custom retryable check if provided
            if is_retryable:
                retryable = is_retryable(e)
            
            if not retryable or retries >= max_retries:
                # Not retryable or maximum retries reached
                break
            
            # Calculate delay with exponential backoff and jitter
            delay = min(base_delay * (2 ** retries) + random.uniform(0, 1), max_delay)
            
            logger.warning(
                f"Retryable error occurred (attempt {retries+1}/{max_retries+1}): {str(e)}. "
                f"Retrying in {delay:.2f} seconds..."
            )
            
            # Wait before retry
            await asyncio.sleep(delay)
            
            retries += 1
    
    # All retries failed
    if last_exception:
        logger.error(f"All retries failed: {str(last_exception)}")
        raise last_exception
    
    # This should never happen
    raise RuntimeError("Unexpected error in retry logic")
```

## Error Monitoring and Alerting

The system includes error monitoring and alerting:

```python
from typing import Dict, Any, Optional
import logging
import json
import time
import os
import boto3
from datetime import datetime, timedelta

# Setup logging
logger = logging.getLogger("monitoring")

class ErrorMonitor:
    """Monitor errors and trigger alerts."""
    
    def __init__(
        self,
        environment: str,
        cloudwatch_client = None,
        sns_topic_arn: Optional[str] = None,
        error_threshold: int = 10,
        time_window: int = 300
    ):
        """
        Initialize error monitor.
        
        Args:
            environment: Environment name
            cloudwatch_client: Optional CloudWatch client
            sns_topic_arn: Optional SNS topic ARN for alerts
            error_threshold: Error threshold for alerting
            time_window: Time window for error threshold (in seconds)
        """
        self.environment = environment
        self.cloudwatch = cloudwatch_client or boto3.client("cloudwatch")
        self.sns = boto3.client("sns") if sns_topic_arn else None
        self.sns_topic_arn = sns_topic_arn
        self.error_threshold = error_threshold
        self.time_window = time_window
        
        # Error counter
        self.error_count = 0
        self.error_times = []
        self.last_alert_time = 0
        
        # Minimum time between alerts (in seconds)
        self.alert_cooldown = 900  # 15 minutes
    
    def record_error(self, error: AppError):
        """
        Record error and check for alerting.
        
        Args:
            error: Application error
        """
        # Record error time
        current_time = time.time()
        self.error_times.append(current_time)
        
        # Remove old errors
        self.error_times = [t for t in self.error_times if t > current_time - self.time_window]
        
        # Update error count
        self.error_count = len(self.error_times)
        
        # Report to CloudWatch
        self._report_to_cloudwatch(error)
        
        # Check for alert
        if self._should_alert():
            self._send_alert(error)
    
    def _report_to_cloudwatch(self, error: AppError):
        """
        Report error to CloudWatch.
        
        Args:
            error: Application error
        """
        try:
            # Create CloudWatch metrics
            self.cloudwatch.put_metric_data(
                Namespace="AIProcessors",
                MetricData=[
                    {
                        "MetricName": "Errors",
                        "Dimensions": [
                            {"Name": "Environment", "Value": self.environment},
                            {"Name": "ErrorCode", "Value": error.code},
                            {"Name": "StatusCode", "Value": str(error.status_code)}
                        ],
                        "Value": 1,
                        "Unit": "Count"
                    }
                ]
            )
        except Exception as e:
            logger.error(f"Failed to report error to CloudWatch: {str(e)}")
    
    def _should_alert(self) -> bool:
        """
        Check if alert should be triggered.
        
        Returns:
            True if alert should be triggered, False otherwise
        """
        current_time = time.time()
        
        # Check if in cooldown period
        if current_time - self.last_alert_time < self.alert_cooldown:
            return False
        
        # Check if error threshold is exceeded
        return self.error_count >= self.error_threshold
    
    def _send_alert(self, latest_error: AppError):
        """
        Send alert.
        
        Args:
            latest_error: Latest error that triggered the alert
        """
        if not self.sns or not self.sns_topic_arn:
            logger.warning("SNS not configured, skipping alert")
            return
        
        try:
            # Update last alert time
            self.last_alert_time = time.time()
            
            # Create alert message
            message = {
                "environment": self.environment,
                "alert_type": "error_threshold",
                "error_count": self.error_count,
                "time_window_seconds": self.time_window,
                "latest_error": {
                    "code": latest_error.code,
                    "message": latest_error.message,
                    "status_code": latest_error.status_code,
                    "trace_id": latest_error.trace_id,
                    "timestamp": datetime.utcnow().isoformat()
                }
            }
            
            # Send SNS notification
            self.sns.publish(
                TopicArn=self.sns_topic_arn,
                Subject=f"Error Alert - {self.environment}",
                Message=json.dumps(message)
            )
            
            logger.info(f"Sent error alert: {self.error_count} errors in {self.time_window} seconds")
        except Exception as e:
            logger.error(f"Failed to send error alert: {str(e)}")
```

## Best Practices

1. **Error Classification**:
   - Use specific error types for different error categories
   - Provide detailed error messages with context
   - Include error codes for programmatic handling

2. **Security Considerations**:
   - Never expose sensitive information in error responses
   - Sanitize error details in production environments
   - Use generic error messages for security-related errors

3. **Logging**:
   - Log all errors with appropriate context
   - Include trace IDs for correlation
   - Use structured logging for easier analysis
   - Log at appropriate severity levels

4. **Recovery Strategies**:
   - Implement retries for transient errors
   - Use circuit breakers for failing services
   - Provide graceful degradation when possible
   - Clean up resources on failures

5. **Client Experience**:
   - Return user-friendly error messages
   - Provide clear guidance on how to resolve errors
   - Include error IDs for support reference
   - Use appropriate HTTP status codes

## References

1. [FastAPI Error Handling](https://fastapi.tiangolo.com/tutorial/handling-errors/)
2. [AWS Lambda Error Handling](https://docs.aws.amazon.com/lambda/latest/dg/python-exceptions.html)
3. [HTTP Status Codes](https://www.rfc-editor.org/rfc/rfc7231#section-6)
4. [Error Handling Best Practices](https://www.owasp.org/index.php/Error_Handling)
5. [Python Exception Handling](https://docs.python.org/3/tutorial/errors.html)
6. [AWS Service Quotas and Limits](https://docs.aws.amazon.com/general/latest/gr/aws_service_limits.html)