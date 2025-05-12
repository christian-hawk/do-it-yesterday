# 4. Lambda Handlers

This document outlines the standards and best practices for implementing AWS Lambda function handlers in the AI Processors system.

## Lambda Function Structure

Each Lambda function should follow this standard directory structure:

```
lambda_functions/function_name/
├── __init__.py           # Version and metadata
├── app.py                # Lambda handler code
├── requirements.txt      # Function-specific dependencies
└── README.md             # Function documentation
```

## Handler Implementation

Lambda handlers should follow these principles:

1. **Single responsibility**: Each handler should have a focused purpose
2. **Thin handlers**: Delegate business logic to imported services
3. **Error handling**: Properly catch and report errors
4. **Validation**: Validate all inputs
5. **Logging**: Include appropriate logging
6. **Metrics**: Record relevant metrics

### Standard Handler Pattern

```python
"""Lambda handler for document extraction."""

import json
import logging
import os
from typing import Dict, Any, Optional

# Configure logging
from common.logging import configure_logging
logger = configure_logging(__name__, log_level=os.environ.get("LOG_LEVEL", "INFO"))

# Import dependencies
from common.models.document import Document, DocumentMetadata
from common.services.s3_service import S3Service
from common.services.dynamo_service import DynamoService
from ai_services.factory import create_ai_service
from extraction.processors.document_processor import DocumentProcessor


# Initialize services (outside of handler for reuse across invocations)
s3_service = S3Service()
dynamo_service = DynamoService(table_name=os.environ["EXTRACTIONS_TABLE"])
document_processor = DocumentProcessor()


def handler(event: Dict[str, Any], context: Any) -> Dict[str, Any]:
    """
    Handle document extraction requests.
    
    Args:
        event: Lambda event containing request details
        context: Lambda context
        
    Returns:
        API Gateway response with extraction results
    """
    logger.info("Processing extraction request")
    logger.debug(f"Event: {json.dumps(event)}")
    
    try:
        # Extract request parameters
        request_body = parse_request(event)
        document_id = request_body.get("documentId")
        template_id = request_body.get("templateId")
        model_type = request_body.get("modelType", "default")
        
        if not document_id:
            return create_response(400, {"error": "documentId is required"})
            
        # Get document metadata
        metadata = dynamo_service.get_document_metadata(document_id)
        if not metadata:
            return create_response(404, {"error": f"Document not found: {document_id}"})
            
        # Download document
        bucket = metadata.bucket
        key = metadata.key
        document_bytes = s3_service.get_object(bucket, key)
        
        # Process document
        document = Document(
            id=document_id,
            content=document_bytes,
            metadata=metadata
        )
        
        process_result = document_processor.process(document)
        
        # Create AI service and extract data
        ai_service = create_ai_service(model_type)
        extraction_result = ai_service.extract(
            text=process_result.text,
            template_id=template_id,
            document_id=document_id
        )
        
        # Store extraction result
        dynamo_service.store_extraction_result(extraction_result)
        
        # Return successful response
        return create_response(200, {
            "extractionId": extraction_result.id,
            "documentId": document_id,
            "fields": [field.dict() for field in extraction_result.fields],
            "status": "completed",
            "timestamp": extraction_result.timestamp.isoformat()
        })
        
    except Exception as e:
        # Log the error
        logger.exception(f"Error processing extraction: {str(e)}")
        
        # Return error response
        return create_response(500, {
            "error": "Internal server error",
            "message": str(e)
        })


def parse_request(event: Dict[str, Any]) -> Dict[str, Any]:
    """Parse the request parameters from the Lambda event."""
    # Handle different event sources
    if "body" in event:
        # API Gateway event
        if isinstance(event["body"], str):
            return json.loads(event["body"])
        return event["body"] or {}
    elif "Records" in event:
        # S3 event
        record = event["Records"][0]
        return {
            "documentId": record["s3"]["object"]["key"],
            "bucket": record["s3"]["bucket"]["name"]
        }
    else:
        # Direct invocation
        return event


def create_response(status_code: int, body: Dict[str, Any]) -> Dict[str, Any]:
    """Create a standardized API Gateway response."""
    return {
        "statusCode": status_code,
        "headers": {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "OPTIONS,POST,GET",
            "Access-Control-Allow-Headers": "Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token"
        },
        "body": json.dumps(body)
    }
```

## Event Sources

Lambda functions can be triggered by various event sources:

### API Gateway

For API Gateway events:

```json
{
  "resource": "/extract",
  "path": "/extract",
  "httpMethod": "POST",
  "headers": {
    "Content-Type": "application/json"
  },
  "body": "{\"documentId\":\"doc-123\",\"templateId\":\"template-456\"}"
}
```

Example handler:
```python
def handler(event, context):
    body = json.loads(event["body"])
    document_id = body.get("documentId")
    # Process request...
```

### S3 Events

For S3 bucket events:

```json
{
  "Records": [
    {
      "eventSource": "aws:s3",
      "s3": {
        "bucket": {
          "name": "document-bucket"
        },
        "object": {
          "key": "documents/invoice-123.pdf"
        }
      }
    }
  ]
}
```

Example handler:
```python
def handler(event, context):
    record = event["Records"][0]
    bucket = record["s3"]["bucket"]["name"]
    key = record["s3"]["object"]["key"]
    # Process S3 object...
```

### SQS Messages

For SQS queue events:

```json
{
  "Records": [
    {
      "messageId": "msg-123",
      "body": "{\"documentId\":\"doc-123\",\"action\":\"process\"}"
    }
  ]
}
```

Example handler:
```python
def handler(event, context):
    for record in event["Records"]:
        message = json.loads(record["body"])
        document_id = message.get("documentId")
        action = message.get("action")
        # Process message...
```

## Environment Variables

Lambda functions should use environment variables for configuration:

```python
import os

# Required environment variables
EXTRACTIONS_TABLE = os.environ["EXTRACTIONS_TABLE"]
DOCUMENTS_BUCKET = os.environ["DOCUMENTS_BUCKET"]

# Optional environment variables with defaults
LOG_LEVEL = os.environ.get("LOG_LEVEL", "INFO")
MAX_DOCUMENT_SIZE = int(os.environ.get("MAX_DOCUMENT_SIZE", "10485760"))  # 10MB
DEFAULT_MODEL = os.environ.get("DEFAULT_MODEL", "claude-3")
```

These should be defined in the CloudFormation/SAM template:

```yaml
Resources:
  DocumentProcessorFunction:
    Type: AWS::Serverless::Function
    Properties:
      CodeUri: src/lambda_functions/document_processor/
      Handler: app.handler
      Runtime: python3.11
      Environment:
        Variables:
          EXTRACTIONS_TABLE: !Ref ExtractionsTable
          DOCUMENTS_BUCKET: !Ref DocumentsBucket
          LOG_LEVEL: INFO
          MAX_DOCUMENT_SIZE: 10485760
          DEFAULT_MODEL: claude-3
```

## Versions and Aliases

Lambda functions should use versioning and aliases:

1. **Versioning**: Publish a new version with each deployment
2. **Aliases**: Use aliases for environment stages (`dev`, `staging`, `prod`)

This is managed in the CloudFormation/SAM template:

```yaml
DocumentProcessorFunction:
  Type: AWS::Serverless::Function
  Properties:
    # ... other properties
    AutoPublishAlias: live
    DeploymentPreference:
      Type: AllAtOnce # or Canary10Percent5Minutes, etc.
```

## Cold Start Optimization

To minimize cold start times:

1. **Keep handler functions small**
2. **Initialize clients outside the handler**
3. **Use Lambda layers for common dependencies**
4. **Set appropriate memory allocation**
5. **Use provisioned concurrency for critical functions**

Example for reducing cold starts:

```python
# Initialize OUTSIDE the handler function
s3_client = boto3.client('s3')
dynamo_resource = boto3.resource('dynamodb')
table = dynamo_resource.Table(os.environ['EXTRACTIONS_TABLE'])

# Import only what you need
from common.models import Document  # NOT: from common.models import *

def handler(event, context):
    # Handler code here
```

## Error Handling

Implement proper error handling:

1. **Catch and log exceptions**
2. **Return appropriate HTTP status codes**
3. **Include informative error messages**
4. **Avoid exposing sensitive details**

Example:

```python
def handler(event, context):
    try:
        # Process request
        result = process_document(event)
        return create_success_response(result)
    except ValidationError as e:
        logger.warning(f"Validation error: {str(e)}")
        return create_error_response(400, "Invalid request", str(e))
    except DocumentNotFoundError as e:
        logger.warning(f"Document not found: {str(e)}")
        return create_error_response(404, "Document not found", str(e))
    except Exception as e:
        # Log full details for unexpected errors
        logger.exception(f"Unexpected error: {str(e)}")
        # Return generic message to user
        return create_error_response(500, "Internal server error")
```

## Testing Lambda Handlers

Write tests for all Lambda handlers:

1. **Unit tests** for handler logic
2. **Integration tests** with local services
3. **End-to-end tests** against deployed functions

Example unit test:
```python
def test_handler_success():
    # Arrange
    event = {
        "body": json.dumps({
            "documentId": "test-doc-123",
            "templateId": "test-template-456"
        })
    }
    
    # Mock services
    s3_service.get_object = mock.MagicMock(return_value=b"test document content")
    document_processor.process = mock.MagicMock(return_value=ProcessResult(text="processed text"))
    ai_service.extract = mock.MagicMock(return_value=ExtractionResult(...))
    
    # Act
    response = handler(event, {})
    
    # Assert
    assert response["statusCode"] == 200
    body = json.loads(response["body"])
    assert "extractionId" in body
    assert body["documentId"] == "test-doc-123"
```

## Performance Monitoring

Monitor Lambda function performance:

1. **CloudWatch Metrics** for invocation count, duration, errors
2. **X-Ray Tracing** for detailed performance analysis
3. **Custom Metrics** for business-specific measurements

Add X-Ray tracing:
```python
from aws_xray_sdk.core import xray_recorder
from aws_xray_sdk.core import patch_all

# Patch boto3 and other libraries for X-Ray tracing
patch_all()

@xray_recorder.capture('handler')
def handler(event, context):
    # Handler code here
```

## Deployment

Deploy Lambda functions with SAM or CloudFormation:

```bash
sam build
sam deploy --guided  # for interactive deployment
```

Or in CI/CD pipeline:
```bash
sam build
sam deploy --stack-name ai-processors-${STAGE} \
           --s3-bucket deployment-artifacts-${STAGE} \
           --parameter-overrides Stage=${STAGE}
```

## Security Considerations

Implement security best practices:

1. **Least privilege IAM roles**
2. **Input validation** for all parameters
3. **Secrets management** for sensitive values
4. **Encryption in transit and at rest**
5. **Audit logging** for sensitive operations

Example IAM policy (in CloudFormation/SAM):
```yaml
DocumentProcessorFunction:
  Type: AWS::Serverless::Function
  Properties:
    # ... other properties
    Policies:
      - S3ReadPolicy:
          BucketName: !Ref DocumentsBucket
      - DynamoDBCrudPolicy:
          TableName: !Ref ExtractionsTable
      - SSMParameterReadPolicy:
          ParameterName: !Sub "/ai-processors/${Stage}/api-keys/*"
```

---
➡️ [Next: AI Services](./05-ai-services.md)  
⬅️ [Back: Module Development](./03-module-development.md)