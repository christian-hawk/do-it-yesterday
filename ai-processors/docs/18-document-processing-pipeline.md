# Document Processing Pipeline

**Version:** 1.0.0

## Overview

This document describes the end-to-end document processing pipeline of the AI Processors system. It details the stages, components, and workflows involved in processing documents from reception to delivery of structured data.

## Key Principles

1. **Staged Processing**: Break document processing into distinct stages for flexibility and optimization
2. **Data Validation**: Validate data at each stage to ensure quality and consistency
3. **Error Recovery**: Implement robust error handling and recovery mechanisms
4. **Observability**: Enable monitoring and tracking of documents through the pipeline
5. **Scalability**: Design for independent scaling of pipeline components

## Pipeline Architecture

The document processing pipeline consists of the following main stages:

```
┌───────────────┐     ┌───────────────┐     ┌───────────────┐     ┌───────────────┐
│  Document     │     │  Document     │     │  AI           │     │  Data         │
│  Reception    │────▶│  Preparation  │────▶│  Processing   │────▶│  Integration  │
└───────────────┘     └───────────────┘     └───────────────┘     └───────────────┘
       │                     │                     │                     │
       ▼                     ▼                     ▼                     ▼
┌────────────────┐     ┌───────────────┐     ┌───────────────┐     ┌───────────────┐
│  Document      │     │  OCR          │     │  Model        │     │  Schema       │
│  Classification│     │  Processing   │     │  Selection    │     │  Validation   │
└────────────────┘     └───────────────┘     └───────────────┘     └───────────────┘
       │                     │                     │                     │
       ▼                     ▼                     ▼                     ▼
┌───────────────┐     ┌───────────────┐     ┌───────────────┐     ┌───────────────┐
│  Template     │     │  Image        │     │  Result       │     │  Client       │
│  Selection    │     │  Enhancement  │     │  Processing   │     │  Delivery     │
└───────────────┘     └───────────────┘     └───────────────┘     └───────────────┘
```

## Pipeline Stages

### 1. Document Reception

This stage handles the initial receipt and registration of documents into the system.

#### Components

* **Upload Handler**: Processes document uploads via API
* **Document Validator**: Verifies document format and basic integrity
* **Metadata Extractor**: Extracts basic metadata from the document
* **Document Classifier**: Performs initial document type classification

#### Implementation

```python
from typing import Dict, Any, Optional, BinaryIO
import uuid
import magic
import os
from datetime import datetime

class DocumentReceptionService:
    """Service for handling document reception."""
    
    def __init__(self, document_repository, classifier_service):
        self.document_repository = document_repository
        self.classifier_service = classifier_service
        
    async def receive_document(self, file_obj: BinaryIO, metadata: Dict[str, Any]) -> str:
        """
        Process a new document upload.
        
        Args:
            file_obj: The uploaded file object
            metadata: User-provided metadata
            
        Returns:
            Document ID of the newly created document
        """
        # Read document content
        document_content = file_obj.read()
        
        # Generate document ID
        document_id = str(uuid.uuid4())
        
        # Validate document
        self._validate_document(document_content)
        
        # Extract basic metadata
        extracted_metadata = self._extract_metadata(document_content, file_obj.name)
        
        # Merge with user-provided metadata
        document_metadata = {**extracted_metadata, **metadata}
        
        # Classify document if type not provided
        if "document_type" not in document_metadata:
            document_metadata["document_type"] = await self.classifier_service.classify_document(
                document_content, document_metadata
            )
        
        # Store document
        await self.document_repository.store_document(
            document_id=document_id,
            content=document_content,
            metadata=document_metadata
        )
        
        # Trigger document preparation
        await self._trigger_document_preparation(document_id)
        
        return document_id
        
    def _validate_document(self, content: bytes) -> None:
        """Validate the document content."""
        # Check document size
        if len(content) > 50 * 1024 * 1024:  # 50 MB limit
            raise ValueError("Document size exceeds maximum allowed (50 MB)")
            
        # Check document type
        mime_type = magic.from_buffer(content, mime=True)
        allowed_types = [
            "application/pdf",
            "image/jpeg",
            "image/png",
            "image/tiff",
            "application/msword",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        ]
        
        if mime_type not in allowed_types:
            raise ValueError(f"Unsupported document type: {mime_type}")
            
    def _extract_metadata(self, content: bytes, filename: str) -> Dict[str, Any]:
        """Extract basic metadata from the document content and filename."""
        # Get file type
        mime_type = magic.from_buffer(content, mime=True)
        
        # Basic metadata
        metadata = {
            "filename": filename,
            "file_type": mime_type,
            "file_size": len(content),
            "upload_timestamp": datetime.utcnow().isoformat(),
            "processing_status": "received"
        }
        
        # Extract more metadata based on file type
        # For example, PDF metadata extraction, image dimensions, etc.
        
        return metadata
        
    async def _trigger_document_preparation(self, document_id: str) -> None:
        """Trigger the document preparation stage."""
        # This could be an event, a queue message, or a direct call
        # depending on the architecture
        # For example:
        await eventbridge_client.put_events(
            Entries=[
                {
                    "Source": "document.reception",
                    "DetailType": "DocumentReceived",
                    "Detail": json.dumps({"document_id": document_id}),
                    "EventBusName": "document-processing-bus"
                }
            ]
        )
```

### 2. Document Preparation

This stage prepares the document for AI processing by optimizing the content and extracting text.

#### Components

* **Document Fetcher**: Retrieves document from storage
* **OCR Processor**: Performs OCR on images and non-searchable PDFs
* **Image Enhancer**: Improves image quality for better processing
* **Content Extractor**: Extracts text and structure from documents
* **Document Splitter**: Splits large documents into processable chunks

#### Implementation

```python
from typing import Dict, Any, Optional, List
import fitz  # PyMuPDF
from PIL import Image
import pytesseract
import io
import numpy as np
import cv2

class DocumentPreparationService:
    """Service for preparing documents for AI processing."""
    
    def __init__(self, document_repository):
        self.document_repository = document_repository
        
    async def prepare_document(self, document_id: str) -> Dict[str, Any]:
        """
        Prepare a document for AI processing.
        
        Args:
            document_id: The ID of the document to prepare
            
        Returns:
            Dictionary with preparation results
        """
        # Retrieve document
        document = await self.document_repository.get_document(document_id)
        if not document:
            raise ValueError(f"Document not found: {document_id}")
            
        content = document["content"]
        metadata = document["metadata"]
        
        # Update processing status
        metadata["processing_status"] = "preparing"
        await self.document_repository.update_metadata(document_id, metadata)
        
        # Extract text based on document type
        text_extraction_results = await self._extract_text(content, metadata)
        
        # Update document with extracted text and metadata
        preparation_results = {
            "extracted_text": text_extraction_results["text"],
            "page_count": text_extraction_results.get("page_count", 1),
            "has_images": text_extraction_results.get("has_images", False),
            "text_extraction_method": text_extraction_results["method"],
            "preparation_timestamp": datetime.utcnow().isoformat()
        }
        
        # Update document metadata
        metadata.update({
            "processing_status": "prepared",
            "preparation_results": preparation_results
        })
        
        await self.document_repository.update_metadata(document_id, metadata)
        
        # Store extracted text
        await self.document_repository.store_document_text(
            document_id=document_id,
            text=text_extraction_results["text"],
            page_texts=text_extraction_results.get("page_texts", [])
        )
        
        # Trigger next pipeline stage
        await self._trigger_ai_processing(document_id)
        
        return preparation_results
        
    async def _extract_text(self, content: bytes, metadata: Dict[str, Any]) -> Dict[str, Any]:
        """Extract text from document based on its type."""
        file_type = metadata.get("file_type", "")
        
        if file_type.startswith("image/"):
            return await self._process_image(content)
            
        elif file_type == "application/pdf":
            return await self._process_pdf(content)
            
        elif file_type in ["application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"]:
            return await self._process_word_document(content)
            
        else:
            # Fall back to generic text extraction
            return {
                "text": content.decode("utf-8", errors="ignore"),
                "method": "simple_decode",
                "page_count": 1
            }
            
    async def _process_pdf(self, content: bytes) -> Dict[str, Any]:
        """Process a PDF document."""
        pdf_document = fitz.open(stream=content, filetype="pdf")
        page_count = pdf_document.page_count
        has_images = False
        
        # Extract text from each page
        full_text = []
        page_texts = []
        
        for page_num in range(page_count):
            page = pdf_document.load_page(page_num)
            
            # Check if page has text
            page_text = page.get_text()
            
            # If minimal text is found, perform OCR on the page
            if len(page_text.strip()) < 100:
                # Render page to image
                pix = page.get_pixmap(alpha=False)
                img_data = pix.tobytes()
                img = Image.frombytes("RGB", [pix.width, pix.height], img_data)
                
                # Perform OCR
                ocr_text = pytesseract.image_to_string(img)
                
                # Use OCR text if it's longer than the extracted text
                if len(ocr_text.strip()) > len(page_text.strip()):
                    page_text = ocr_text
                    has_images = True
                    
            full_text.append(page_text)
            page_texts.append(page_text)
            
        return {
            "text": "\n\n".join(full_text),
            "page_texts": page_texts,
            "method": "pdf_extraction_with_ocr_fallback" if has_images else "pdf_extraction",
            "page_count": page_count,
            "has_images": has_images
        }
        
    async def _process_image(self, content: bytes) -> Dict[str, Any]:
        """Process an image document."""
        # Load image
        img = Image.open(io.BytesIO(content))
        
        # Enhance image for better OCR
        img_array = np.array(img)
        
        # Convert to grayscale if color
        if len(img_array.shape) > 2 and img_array.shape[2] >= 3:
            gray = cv2.cvtColor(img_array, cv2.COLOR_RGB2GRAY)
        else:
            gray = img_array
            
        # Apply adaptive thresholding
        binary = cv2.adaptiveThreshold(
            gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY, 11, 2
        )
        
        # Denoise
        denoised = cv2.fastNlMeansDenoising(binary, None, 10, 7, 21)
        
        # Convert back to PIL Image
        enhanced_img = Image.fromarray(denoised)
        
        # Perform OCR on enhanced image
        text = pytesseract.image_to_string(enhanced_img)
        
        return {
            "text": text,
            "page_texts": [text],
            "method": "image_ocr_with_enhancement",
            "page_count": 1,
            "has_images": True
        }
        
    async def _process_word_document(self, content: bytes) -> Dict[str, Any]:
        """Process a Word document."""
        # Implementation would depend on the chosen library
        # For example, using python-docx or a service like Tika
        
        # For simplicity, this is a placeholder
        return {
            "text": "Word document text extraction placeholder",
            "method": "word_extraction",
            "page_count": 1,
            "has_images": False
        }
        
    async def _trigger_ai_processing(self, document_id: str) -> None:
        """Trigger the AI processing stage."""
        await eventbridge_client.put_events(
            Entries=[
                {
                    "Source": "document.preparation",
                    "DetailType": "DocumentPrepared",
                    "Detail": json.dumps({"document_id": document_id}),
                    "EventBusName": "document-processing-bus"
                }
            ]
        )
```

### 3. AI Processing

This stage processes the prepared document using AI models to extract structured information.

#### Components

* **Model Selector**: Selects the appropriate AI model
* **Prompt Generator**: Generates the prompt for the AI model
* **AI Service Client**: Communicates with AI service providers
* **Response Parser**: Parses and validates the AI response
* **Result Processor**: Processes and structures the results

#### Implementation

```python
from typing import Dict, Any, Optional, List
import json
import re
from datetime import datetime

class AIProcessingService:
    """Service for processing documents with AI models."""
    
    def __init__(
        self, 
        document_repository, 
        model_selector, 
        prompt_repository, 
        ai_service_registry,
        fallback_handler
    ):
        self.document_repository = document_repository
        self.model_selector = model_selector
        self.prompt_repository = prompt_repository
        self.ai_service_registry = ai_service_registry
        self.fallback_handler = fallback_handler
        
    async def process_document(self, document_id: str) -> Dict[str, Any]:
        """
        Process a document using AI models.
        
        Args:
            document_id: The ID of the document to process
            
        Returns:
            Dictionary with processing results
        """
        # Retrieve document and metadata
        document = await self.document_repository.get_document(document_id)
        if not document:
            raise ValueError(f"Document not found: {document_id}")
            
        metadata = document["metadata"]
        content = document["content"]
        
        # Get extracted text
        text_result = await self.document_repository.get_document_text(document_id)
        if not text_result:
            raise ValueError(f"Document text not found: {document_id}")
            
        document_text = text_result["text"]
        
        # Update processing status
        metadata["processing_status"] = "processing"
        await self.document_repository.update_metadata(document_id, metadata)
        
        # Determine document type and complexity
        document_type = metadata.get("document_type", "general_document")
        document_complexity = metadata.get("preparation_results", {}).get("complexity", "medium")
        client_id = metadata.get("client_id")
        
        # Select AI model
        model = self.model_selector.select_model(
            document_type=document_type,
            document_complexity=document_complexity,
            client_id=client_id,
            document_size=len(content)
        )
        
        # Get prompt template
        prompt_template = self.prompt_repository.get_template_for_document_type(document_type)
        if not prompt_template:
            raise ValueError(f"No prompt template found for document type: {document_type}")
            
        # Prepare context for prompt rendering
        context = {
            "document_id": document_id,
            "client_id": client_id,
            "client_specific_instructions": metadata.get("client_specific_instructions", "")
        }
        
        # Render the prompt
        rendered_prompt = prompt_template.render(context)
        
        # Get AI provider
        provider = self.ai_service_registry.get_provider(model.provider)
        if not provider:
            raise ValueError(f"No provider found for model provider: {model.provider}")
            
        # Process with fallback handling
        processing_start = datetime.utcnow()
        result = await self.fallback_handler.process_with_fallback(
            document=content,
            document_text=document_text,
            primary_model=model,
            provider=provider,
            prompt_template=rendered_prompt
        )
        processing_end = datetime.utcnow()
        
        # Extract and validate results
        extraction_result = await self._process_ai_response(result, document_type)
        
        # Update document metadata
        processing_results = {
            "model_id": model.id,
            "model_provider": model.provider,
            "processing_start": processing_start.isoformat(),
            "processing_end": processing_end.isoformat(),
            "processing_time_seconds": (processing_end - processing_start).total_seconds(),
            "tokens": result.get("metadata", {}).get("tokens", {}),
            "fallback_info": result.get("fallback_info", {}),
            "success": extraction_result["success"]
        }
        
        metadata.update({
            "processing_status": "processed" if extraction_result["success"] else "failed",
            "processing_results": processing_results
        })
        
        await self.document_repository.update_metadata(document_id, metadata)
        
        # Store extraction results
        if extraction_result["success"]:
            await self.document_repository.store_extraction_results(
                document_id=document_id,
                results=extraction_result["data"]
            )
            
            # Trigger next pipeline stage
            await self._trigger_data_integration(document_id)
            
        return {
            "success": extraction_result["success"],
            "processing_results": processing_results,
            "extraction_results": extraction_result["data"] if extraction_result["success"] else None,
            "errors": extraction_result.get("errors", [])
        }
        
    async def _process_ai_response(self, result: Dict[str, Any], document_type: str) -> Dict[str, Any]:
        """Process and validate the AI response."""
        if not result.get("success", False):
            return {
                "success": False,
                "errors": [result.get("error", "Unknown processing error")],
                "data": None
            }
            
        # Extract result data
        result_data = result.get("result", {})
        
        if not result_data:
            return {
                "success": False,
                "errors": ["Empty result from AI model"],
                "data": None
            }
            
        # Validate results based on document type
        validation_result = await self._validate_extraction(result_data, document_type)
        
        if not validation_result["valid"]:
            return {
                "success": False,
                "errors": validation_result["errors"],
                "data": result_data
            }
            
        return {
            "success": True,
            "data": result_data
        }
        
    async def _validate_extraction(self, data: Dict[str, Any], document_type: str) -> Dict[str, Any]:
        """Validate the extracted data based on document type."""
        errors = []
        
        # Basic validation - check if required fields exist
        if document_type == "lab_report":
            required_fields = ["sample", "tests"]
            
            for field in required_fields:
                if field not in data:
                    errors.append(f"Missing required field: {field}")
                    
            # Validate tests array
            if "tests" in data and isinstance(data["tests"], list):
                for i, test in enumerate(data["tests"]):
                    if not isinstance(test, dict):
                        errors.append(f"Test at index {i} is not an object")
                        continue
                        
                    if "name" not in test:
                        errors.append(f"Test at index {i} is missing required field: name")
                        
                    if "result" not in test:
                        errors.append(f"Test at index {i} is missing required field: result")
                        
        # Add validation for other document types
                        
        return {
            "valid": len(errors) == 0,
            "errors": errors
        }
        
    async def _trigger_data_integration(self, document_id: str) -> None:
        """Trigger the data integration stage."""
        await eventbridge_client.put_events(
            Entries=[
                {
                    "Source": "document.processing",
                    "DetailType": "DocumentProcessed",
                    "Detail": json.dumps({"document_id": document_id}),
                    "EventBusName": "document-processing-bus"
                }
            ]
        )
```

### 4. Data Integration

This stage validates, transforms, and integrates the extracted data with client systems.

#### Components

* **Schema Validator**: Validates data against client schemas
* **Data Transformer**: Transforms data to client-specific formats
* **Integration Service**: Sends data to client systems
* **Notification Service**: Notifies users of processing completion
* **Archival Service**: Archives documents and processing results

#### Implementation

```python
from typing import Dict, Any, Optional, List
import jsonschema
from datetime import datetime

class DataIntegrationService:
    """Service for integrating extracted data with client systems."""
    
    def __init__(
        self,
        document_repository,
        client_repository,
        schema_repository,
        notification_service
    ):
        self.document_repository = document_repository
        self.client_repository = client_repository
        self.schema_repository = schema_repository
        self.notification_service = notification_service
        
    async def integrate_data(self, document_id: str) -> Dict[str, Any]:
        """
        Integrate extracted data with client systems.
        
        Args:
            document_id: The ID of the document to integrate
            
        Returns:
            Dictionary with integration results
        """
        # Retrieve document metadata
        document = await self.document_repository.get_document(document_id)
        if not document:
            raise ValueError(f"Document not found: {document_id}")
            
        metadata = document["metadata"]
        client_id = metadata.get("client_id")
        
        if not client_id:
            raise ValueError(f"No client ID found for document: {document_id}")
            
        # Get extraction results
        extraction_results = await self.document_repository.get_extraction_results(document_id)
        if not extraction_results:
            raise ValueError(f"No extraction results found for document: {document_id}")
            
        # Update processing status
        metadata["processing_status"] = "integrating"
        await self.document_repository.update_metadata(document_id, metadata)
        
        # Get client integration settings
        client = await self.client_repository.get_client(client_id)
        if not client:
            raise ValueError(f"Client not found: {client_id}")
            
        # Get validation schema for document type
        document_type = metadata.get("document_type", "general_document")
        schema = await self.schema_repository.get_schema(client_id, document_type)
        
        # Validate data against schema
        validation_result = await self._validate_against_schema(extraction_results, schema)
        
        if not validation_result["valid"]:
            # Update status and store validation errors
            metadata.update({
                "processing_status": "validation_failed",
                "validation_errors": validation_result["errors"]
            })
            
            await self.document_repository.update_metadata(document_id, metadata)
            
            # Notify about validation failure
            await self.notification_service.send_notification(
                client_id=client_id,
                document_id=document_id,
                notification_type="validation_failure",
                message=f"Document validation failed: {document_id}",
                details=validation_result["errors"]
            )
            
            return {
                "success": False,
                "errors": validation_result["errors"]
            }
            
        # Transform data if needed
        transformed_data = await self._transform_data(
            data=extraction_results,
            client_id=client_id,
            document_type=document_type
        )
        
        # Store transformed data
        await self.document_repository.store_transformed_results(
            document_id=document_id,
            results=transformed_data
        )
        
        # Send data to client systems if integrations are enabled
        integration_results = []
        
        for integration in client.get("integrations", []):
            if not integration.get("enabled", False):
                continue
                
            integration_result = await self._send_to_integration(
                integration=integration,
                document_id=document_id,
                data=transformed_data
            )
            
            integration_results.append(integration_result)
            
        # Update document status
        integration_success = all(result["success"] for result in integration_results)
        
        metadata.update({
            "processing_status": "completed" if integration_success else "integration_failed",
            "integration_results": integration_results,
            "completion_timestamp": datetime.utcnow().isoformat()
        })
        
        await self.document_repository.update_metadata(document_id, metadata)
        
        # Send notification
        await self.notification_service.send_notification(
            client_id=client_id,
            document_id=document_id,
            notification_type="processing_complete",
            message=f"Document processing completed: {document_id}",
            details={
                "success": integration_success,
                "integration_results": integration_results
            }
        )
        
        return {
            "success": integration_success,
            "integration_results": integration_results
        }
        
    async def _validate_against_schema(self, data: Dict[str, Any], schema: Dict[str, Any]) -> Dict[str, Any]:
        """Validate data against a JSON schema."""
        if not schema:
            return {"valid": True, "errors": []}
            
        try:
            jsonschema.validate(instance=data, schema=schema)
            return {"valid": True, "errors": []}
        except jsonschema.exceptions.ValidationError as e:
            return {
                "valid": False,
                "errors": [
                    {
                        "path": ".".join(str(p) for p in e.path),
                        "message": e.message
                    }
                ]
            }
        except Exception as e:
            return {
                "valid": False,
                "errors": [{"message": str(e)}]
            }
            
    async def _transform_data(self, data: Dict[str, Any], client_id: str, document_type: str) -> Dict[str, Any]:
        """Transform data to client-specific format."""
        # Get transformation settings
        transformation = await self.client_repository.get_transformation(client_id, document_type)
        
        if not transformation:
            # No transformation needed
            return data
            
        # Apply field mappings
        result = {}
        
        for target_field, source_field in transformation.get("field_mappings", {}).items():
            # Handle nested fields with dot notation
            value = data
            for part in source_field.split("."):
                if isinstance(value, dict) and part in value:
                    value = value[part]
                else:
                    value = None
                    break
                    
            # Handle nested target fields
            parts = target_field.split(".")
            current = result
            
            for i, part in enumerate(parts):
                if i == len(parts) - 1:
                    # Last part, set the value
                    current[part] = value
                else:
                    # Intermediate part, ensure the path exists
                    if part not in current:
                        current[part] = {}
                    current = current[part]
                    
        # Apply transformations
        for transform in transformation.get("transformations", []):
            field = transform["field"]
            transform_type = transform["type"]
            
            # Get the field value (handling nested fields)
            parts = field.split(".")
            value = result
            for part in parts[:-1]:
                if part in value:
                    value = value[part]
                else:
                    value = None
                    break
                    
            if value is None or parts[-1] not in value:
                continue
                
            current_value = value[parts[-1]]
            
            # Apply transformation
            if transform_type == "date_format":
                # Convert date format
                try:
                    date_format = transform.get("format", "%Y-%m-%d")
                    date_obj = datetime.strptime(current_value, "%Y-%m-%d")
                    value[parts[-1]] = date_obj.strftime(date_format)
                except:
                    # Keep original if transformation fails
                    pass
                    
            elif transform_type == "numeric_format":
                # Format numeric value
                try:
                    precision = transform.get("precision", 2)
                    value[parts[-1]] = f"{float(current_value):.{precision}f}"
                except:
                    # Keep original if transformation fails
                    pass
                    
            # Additional transformation types can be added here
                    
        return result
        
    async def _send_to_integration(self, integration: Dict[str, Any], document_id: str, data: Dict[str, Any]) -> Dict[str, Any]:
        """Send data to an external integration."""
        integration_type = integration.get("type")
        integration_config = integration.get("config", {})
        
        try:
            if integration_type == "api":
                return await self._api_integration(integration_config, document_id, data)
                
            elif integration_type == "s3":
                return await self._s3_integration(integration_config, document_id, data)
                
            elif integration_type == "database":
                return await self._database_integration(integration_config, document_id, data)
                
            else:
                return {
                    "integration_id": integration.get("id"),
                    "type": integration_type,
                    "success": False,
                    "error": f"Unsupported integration type: {integration_type}"
                }
                
        except Exception as e:
            return {
                "integration_id": integration.get("id"),
                "type": integration_type,
                "success": False,
                "error": str(e)
            }
            
    async def _api_integration(self, config: Dict[str, Any], document_id: str, data: Dict[str, Any]) -> Dict[str, Any]:
        """Send data to an API endpoint."""
        # Implementation of API integration
        return {
            "integration_id": config.get("id"),
            "type": "api",
            "success": True
        }
        
    async def _s3_integration(self, config: Dict[str, Any], document_id: str, data: Dict[str, Any]) -> Dict[str, Any]:
        """Store data in an S3 bucket."""
        # Implementation of S3 integration
        return {
            "integration_id": config.get("id"),
            "type": "s3",
            "success": True
        }
        
    async def _database_integration(self, config: Dict[str, Any], document_id: str, data: Dict[str, Any]) -> Dict[str, Any]:
        """Store data in a database."""
        # Implementation of database integration
        return {
            "integration_id": config.get("id"),
            "type": "database",
            "success": True
        }
```

## Error Handling and Recovery

The pipeline includes robust error handling and recovery mechanisms for each stage.

### Error Handling Strategies

```python
from typing import Dict, Any, Optional, Callable, Awaitable
import time
from enum import Enum
import asyncio

class ErrorSeverity(str, Enum):
    """Severity levels for errors."""
    LOW = "low"       # Non-critical, processing can continue
    MEDIUM = "medium" # Potentially recoverable with intervention
    HIGH = "high"     # Critical, requires immediate attention

class ErrorHandler:
    """Handles errors in the document processing pipeline."""
    
    def __init__(self, document_repository, notification_service):
        self.document_repository = document_repository
        self.notification_service = notification_service
        
    async def handle_error(
        self,
        document_id: str,
        stage: str,
        error: Exception,
        severity: ErrorSeverity = ErrorSeverity.MEDIUM
    ) -> Dict[str, Any]:
        """
        Handle an error in the processing pipeline.
        
        Args:
            document_id: ID of the document being processed
            stage: The pipeline stage where the error occurred
            error: The exception that was raised
            severity: The severity of the error
            
        Returns:
            Dictionary with error handling results
        """
        # Record error
        error_id = await self._record_error(document_id, stage, error, severity)
        
        # Update document status
        await self._update_document_status(document_id, stage, error, severity)
        
        # Send notifications based on severity
        if severity in [ErrorSeverity.MEDIUM, ErrorSeverity.HIGH]:
            await self._send_notifications(document_id, stage, error, severity)
            
        # Determine if recovery should be attempted
        should_recover = await self._should_attempt_recovery(document_id, stage, error, severity)
        
        if should_recover:
            # Schedule recovery
            await self._schedule_recovery(document_id, stage, error_id)
            
        return {
            "error_id": error_id,
            "handled": True,
            "recovery_scheduled": should_recover
        }
        
    async def _record_error(
        self,
        document_id: str,
        stage: str,
        error: Exception,
        severity: ErrorSeverity
    ) -> str:
        """Record error details."""
        error_record = {
            "document_id": document_id,
            "pipeline_stage": stage,
            "error_message": str(error),
            "error_type": type(error).__name__,
            "stack_trace": traceback.format_exc(),
            "severity": severity,
            "timestamp": datetime.utcnow().isoformat(),
            "status": "pending"
        }
        
        # Store error record
        error_id = await self.document_repository.store_processing_error(error_record)
        
        return error_id
        
    async def _update_document_status(
        self,
        document_id: str,
        stage: str,
        error: Exception,
        severity: ErrorSeverity
    ) -> None:
        """Update document status based on error."""
        # Get current metadata
        document = await self.document_repository.get_document(document_id)
        if not document:
            return
            
        metadata = document["metadata"]
        
        # Update status based on severity and stage
        if severity == ErrorSeverity.HIGH:
            status = f"{stage}_failed"
        else:
            status = f"{stage}_error"
            
        metadata.update({
            "processing_status": status,
            "error": {
                "stage": stage,
                "message": str(error),
                "severity": severity,
                "timestamp": datetime.utcnow().isoformat()
            }
        })
        
        await self.document_repository.update_metadata(document_id, metadata)
        
    async def _send_notifications(
        self,
        document_id: str,
        stage: str,
        error: Exception,
        severity: ErrorSeverity
    ) -> None:
        """Send error notifications."""
        # Get document metadata for client information
        document = await self.document_repository.get_document(document_id)
        if not document:
            return
            
        client_id = document["metadata"].get("client_id")
        
        # Prepare notification
        notification = {
            "type": "processing_error",
            "severity": severity,
            "document_id": document_id,
            "message": f"Error processing document at stage '{stage}': {str(error)}",
            "details": {
                "stage": stage,
                "error_type": type(error).__name__,
                "timestamp": datetime.utcnow().isoformat()
            }
        }
        
        # Send to system administrators for all error severities
        await self.notification_service.send_notification(
            recipient="system_admins",
            notification=notification
        )
        
        # Send to client administrators for high severity errors
        if severity == ErrorSeverity.HIGH and client_id:
            await self.notification_service.send_notification(
                recipient=f"client_admins:{client_id}",
                notification=notification
            )
            
    async def _should_attempt_recovery(
        self,
        document_id: str,
        stage: str,
        error: Exception,
        severity: ErrorSeverity
    ) -> bool:
        """Determine if recovery should be attempted."""
        # Get document metadata
        document = await self.document_repository.get_document(document_id)
        if not document:
            return False
            
        metadata = document["metadata"]
        
        # Check number of previous recovery attempts
        recovery_attempts = metadata.get("recovery_attempts", {}).get(stage, 0)
        
        # Don't attempt recovery for high severity errors or after multiple failures
        if severity == ErrorSeverity.HIGH or recovery_attempts >= 3:
            return False
            
        # Check if error is recoverable based on type
        recoverable_errors = [
            "ConnectionError",
            "Timeout",
            "ServiceUnavailable",
            "RateLimitExceeded",
            "TemporaryFailure"
        ]
        
        error_type = type(error).__name__
        
        return error_type in recoverable_errors
        
    async def _schedule_recovery(
        self,
        document_id: str,
        stage: str,
        error_id: str
    ) -> None:
        """Schedule document recovery."""
        # Get document metadata
        document = await self.document_repository.get_document(document_id)
        if not document:
            return
            
        metadata = document["metadata"]
        
        # Update recovery attempts
        recovery_attempts = metadata.get("recovery_attempts", {})
        stage_attempts = recovery_attempts.get(stage, 0)
        
        recovery_attempts[stage] = stage_attempts + 1
        metadata["recovery_attempts"] = recovery_attempts
        
        # Calculate delay based on attempt count (exponential backoff)
        delay_seconds = min(30, 5 * (2 ** stage_attempts))
        
        # Schedule recovery
        recovery_time = datetime.utcnow() + timedelta(seconds=delay_seconds)
        
        recovery_info = {
            "document_id": document_id,
            "stage": stage,
            "error_id": error_id,
            "attempt": stage_attempts + 1,
            "scheduled_time": recovery_time.isoformat()
        }
        
        # Store recovery information
        await self.document_repository.schedule_recovery(recovery_info)
        
        # Update document metadata
        metadata["recovery_scheduled"] = recovery_info
        await self.document_repository.update_metadata(document_id, metadata)
```

### Recovery Mechanism

```python
class RecoveryService:
    """Service for recovering failed document processing."""
    
    def __init__(
        self,
        document_repository,
        document_reception_service,
        document_preparation_service,
        ai_processing_service,
        data_integration_service
    ):
        self.document_repository = document_repository
        self.stage_handlers = {
            "reception": document_reception_service.receive_document,
            "preparation": document_preparation_service.prepare_document,
            "processing": ai_processing_service.process_document,
            "integration": data_integration_service.integrate_data
        }
        
    async def process_recovery_queue(self) -> Dict[str, Any]:
        """Process the recovery queue."""
        # Get scheduled recoveries that are due
        now = datetime.utcnow()
        due_recoveries = await self.document_repository.get_due_recoveries(now)
        
        results = {
            "total": len(due_recoveries),
            "successful": 0,
            "failed": 0,
            "details": []
        }
        
        for recovery in due_recoveries:
            result = await self._attempt_recovery(recovery)
            results["details"].append(result)
            
            if result["success"]:
                results["successful"] += 1
            else:
                results["failed"] += 1
                
        return results
        
    async def _attempt_recovery(self, recovery: Dict[str, Any]) -> Dict[str, Any]:
        """Attempt to recover a document."""
        document_id = recovery["document_id"]
        stage = recovery["stage"]
        
        try:
            # Get the handler for the stage
            handler = self.stage_handlers.get(stage)
            
            if not handler:
                return {
                    "document_id": document_id,
                    "recovery_id": recovery["id"],
                    "stage": stage,
                    "success": False,
                    "error": f"No handler found for stage: {stage}"
                }
                
            # Get document
            document = await self.document_repository.get_document(document_id)
            if not document:
                return {
                    "document_id": document_id,
                    "recovery_id": recovery["id"],
                    "stage": stage,
                    "success": False,
                    "error": "Document not found"
                }
                
            # Update document status
            metadata = document["metadata"]
            metadata["processing_status"] = f"{stage}_recovery"
            await self.document_repository.update_metadata(document_id, metadata)
            
            # Call the appropriate handler
            if stage == "reception":
                # Special handling for reception stage
                result = await handler(
                    file_obj=io.BytesIO(document["content"]),
                    metadata=metadata
                )
            else:
                # Standard handling for other stages
                result = await handler(document_id)
                
            # Update recovery record
            recovery_result = {
                "success": True,
                "result": result
            }
            
            await self.document_repository.update_recovery(
                recovery_id=recovery["id"],
                status="completed",
                result=recovery_result
            )
            
            return {
                "document_id": document_id,
                "recovery_id": recovery["id"],
                "stage": stage,
                "success": True
            }
            
        except Exception as e:
            # Record recovery failure
            recovery_result = {
                "success": False,
                "error": str(e)
            }
            
            await self.document_repository.update_recovery(
                recovery_id=recovery["id"],
                status="failed",
                result=recovery_result
            )
            
            # Update document status if max attempts reached
            document = await self.document_repository.get_document(document_id)
            if document:
                metadata = document["metadata"]
                recovery_attempts = metadata.get("recovery_attempts", {}).get(stage, 0)
                
                if recovery_attempts >= 3:
                    metadata["processing_status"] = f"{stage}_failed_permanent"
                    await self.document_repository.update_metadata(document_id, metadata)
                    
            return {
                "document_id": document_id,
                "recovery_id": recovery["id"],
                "stage": stage,
                "success": False,
                "error": str(e)
            }
```

## Monitoring and Observability

The pipeline includes comprehensive monitoring and observability features.

### Monitoring Implementation

```python
from typing import Dict, Any, Optional, List
from enum import Enum
from datetime import datetime, timedelta

class PipelineStage(str, Enum):
    """Pipeline stages for monitoring."""
    RECEPTION = "reception"
    PREPARATION = "preparation"
    PROCESSING = "processing"
    INTEGRATION = "integration"

class MonitoringService:
    """Service for monitoring the document processing pipeline."""
    
    def __init__(self, document_repository, metrics_client):
        self.document_repository = document_repository
        self.metrics_client = metrics_client
        
    async def record_stage_metrics(self, document_id: str, stage: PipelineStage, result: Dict[str, Any]) -> None:
        """Record metrics for a pipeline stage."""
        # Get document metadata
        document = await self.document_repository.get_document(document_id)
        if not document:
            return
            
        metadata = document["metadata"]
        
        # Extract timing information
        stage_start = metadata.get(f"{stage}_start")
        stage_end = metadata.get(f"{stage}_end")
        
        if not stage_start or not stage_end:
            return
            
        # Parse timestamps
        start_time = datetime.fromisoformat(stage_start)
        end_time = datetime.fromisoformat(stage_end)
        
        # Calculate duration
        duration_seconds = (end_time - start_time).total_seconds()
        
        # Record stage duration
        self.metrics_client.record_metric(
            name=f"document_processing.{stage}.duration",
            value=duration_seconds,
            unit="seconds",
            dimensions={
                "document_id": document_id,
                "document_type": metadata.get("document_type", "unknown"),
                "client_id": metadata.get("client_id", "unknown")
            }
        )
        
        # Record stage success
        success = result.get("success", False)
        self.metrics_client.record_metric(
            name=f"document_processing.{stage}.success",
            value=1 if success else 0,
            unit="count",
            dimensions={
                "document_id": document_id,
                "document_type": metadata.get("document_type", "unknown"),
                "client_id": metadata.get("client_id", "unknown")
            }
        )
        
        # Record stage-specific metrics
        if stage == PipelineStage.PROCESSING:
            # Record AI model metrics
            model_id = result.get("processing_results", {}).get("model_id")
            tokens = result.get("processing_results", {}).get("tokens", {})
            
            if model_id and tokens:
                self.metrics_client.record_metric(
                    name="document_processing.ai.tokens",
                    value=tokens.get("total", 0),
                    unit="count",
                    dimensions={
                        "document_id": document_id,
                        "model_id": model_id
                    }
                )
                
        elif stage == PipelineStage.INTEGRATION:
            # Record integration metrics
            for integration_result in result.get("integration_results", []):
                integration_type = integration_result.get("type", "unknown")
                integration_success = integration_result.get("success", False)
                
                self.metrics_client.record_metric(
                    name="document_processing.integration.success",
                    value=1 if integration_success else 0,
                    unit="count",
                    dimensions={
                        "document_id": document_id,
                        "integration_type": integration_type
                    }
                )
                
    async def get_pipeline_metrics(
        self,
        start_time: datetime,
        end_time: datetime,
        client_id: Optional[str] = None,
        document_type: Optional[str] = None
    ) -> Dict[str, Any]:
        """Get metrics for the document processing pipeline."""
        # Define dimensions for filtering
        dimensions = {}
        if client_id:
            dimensions["client_id"] = client_id
        if document_type:
            dimensions["document_type"] = document_type
            
        # Get metrics for each stage
        stage_metrics = {}
        
        for stage in PipelineStage:
            # Get duration statistics
            duration_stats = await self.metrics_client.get_metric_statistics(
                name=f"document_processing.{stage}.duration",
                start_time=start_time,
                end_time=end_time,
                dimensions=dimensions,
                statistics=["Average", "Minimum", "Maximum", "Sum", "Count"]
            )
            
            # Get success rate
            success_stats = await self.metrics_client.get_metric_statistics(
                name=f"document_processing.{stage}.success",
                start_time=start_time,
                end_time=end_time,
                dimensions=dimensions,
                statistics=["Average", "Sum", "Count"]
            )
            
            # Calculate success rate
            success_rate = 0
            if success_stats.get("Count", 0) > 0:
                success_rate = success_stats.get("Sum", 0) / success_stats.get("Count", 1)
                
            # Store stage metrics
            stage_metrics[stage] = {
                "duration": {
                    "average": duration_stats.get("Average", 0),
                    "minimum": duration_stats.get("Minimum", 0),
                    "maximum": duration_stats.get("Maximum", 0),
                    "total": duration_stats.get("Sum", 0)
                },
                "count": duration_stats.get("Count", 0),
                "success_rate": success_rate
            }
            
        # Get overall pipeline metrics
        total_documents = await self.document_repository.count_documents(
            start_time=start_time,
            end_time=end_time,
            client_id=client_id,
            document_type=document_type
        )
        
        completed_documents = await self.document_repository.count_documents(
            start_time=start_time,
            end_time=end_time,
            client_id=client_id,
            document_type=document_type,
            status="completed"
        )
        
        failed_documents = await self.document_repository.count_documents(
            start_time=start_time,
            end_time=end_time,
            client_id=client_id,
            document_type=document_type,
            status_pattern="%_failed%"
        )
        
        # Calculate overall success rate
        overall_success_rate = 0
        if total_documents > 0:
            overall_success_rate = completed_documents / total_documents
            
        # Return combined metrics
        return {
            "overall": {
                "total_documents": total_documents,
                "completed_documents": completed_documents,
                "failed_documents": failed_documents,
                "success_rate": overall_success_rate
            },
            "stages": stage_metrics,
            "time_range": {
                "start": start_time.isoformat(),
                "end": end_time.isoformat()
            }
        }
        
    async def get_document_processing_timeline(self, document_id: str) -> Dict[str, Any]:
        """Get the processing timeline for a document."""
        # Get document metadata
        document = await self.document_repository.get_document(document_id)
        if not document:
            return {}
            
        metadata = document["metadata"]
        
        # Build timeline
        timeline = []
        
        # Find all timestamp entries in metadata
        for key, value in metadata.items():
            if key.endswith("_timestamp") or key.endswith("_start") or key.endswith("_end"):
                stage = key.rsplit("_", 1)[0]
                action = key.rsplit("_", 1)[1]
                
                timeline.append({
                    "stage": stage,
                    "action": action,
                    "timestamp": value
                })
                
        # Sort by timestamp
        timeline.sort(key=lambda x: x["timestamp"])
        
        # Calculate durations
        start_times = {}
        durations = {}
        
        for event in timeline:
            stage = event["stage"]
            action = event["action"]
            
            if action == "start":
                start_times[stage] = event["timestamp"]
            elif action == "end" and stage in start_times:
                # Calculate duration
                start_time = datetime.fromisoformat(start_times[stage])
                end_time = datetime.fromisoformat(event["timestamp"])
                duration = (end_time - start_time).total_seconds()
                
                durations[stage] = duration
                
        return {
            "document_id": document_id,
            "timeline": timeline,
            "durations": durations,
            "current_status": metadata.get("processing_status", "unknown")
        }
```

## Integration with AWS Lambda

### Lambda Handler Implementation

```python
import json
import os
import boto3
import logging
from typing import Dict, Any

# Set up logging
logger = logging.getLogger()
logger.setLevel(logging.INFO)

# Initialize services
document_repository = None
document_reception_service = None
document_preparation_service = None
ai_processing_service = None
data_integration_service = None
error_handler = None

def init_services():
    """Initialize services lazily."""
    global document_repository, document_reception_service, document_preparation_service, \
           ai_processing_service, data_integration_service, error_handler
    
    # Initialize repositories
    dynamodb = boto3.resource('dynamodb')
    s3 = boto3.resource('s3')
    
    document_repository = DocumentRepository(
        dynamodb_table=dynamodb.Table(os.environ['DOCUMENTS_TABLE']),
        s3_bucket=s3.Bucket(os.environ['DOCUMENT_STORAGE_BUCKET'])
    )
    
    # Initialize services
    # (Additional initialization code here)

def handle_document_reception(event, context):
    """Lambda handler for document reception stage."""
    if not document_reception_service:
        init_services()
        
    try:
        # Parse request
        body = json.loads(event['body'])
        file_content = body.get('file_content')
        metadata = body.get('metadata', {})
        
        # Validate request
        if not file_content:
            return {
                'statusCode': 400,
                'body': json.dumps({'error': 'Missing file content'})
            }
            
        # Process document
        document_id = await document_reception_service.receive_document(
            file_obj=io.BytesIO(base64.b64decode(file_content)),
            metadata=metadata
        )
        
        return {
            'statusCode': 200,
            'body': json.dumps({
                'document_id': document_id,
                'status': 'received'
            })
        }
        
    except Exception as e:
        logger.error(f"Error in document reception: {str(e)}", exc_info=True)
        
        return {
            'statusCode': 500,
            'body': json.dumps({
                'error': str(e)
            })
        }

def handle_document_preparation(event, context):
    """Lambda handler for document preparation stage."""
    if not document_preparation_service:
        init_services()
        
    try:
        # Get document ID from event
        if 'Records' in event:
            # S3 event trigger
            s3_event = event['Records'][0]['s3']
            key = s3_event['object']['key']
            document_id = key.split('/')[-1].split('.')[0]
        else:
            # Direct invocation
            document_id = event.get('document_id')
            
        if not document_id:
            raise ValueError("No document ID found in event")
            
        # Process document
        result = await document_preparation_service.prepare_document(document_id)
        
        return {
            'document_id': document_id,
            'status': 'prepared',
            'result': result
        }
        
    except Exception as e:
        logger.error(f"Error in document preparation: {str(e)}", exc_info=True)
        
        # Handle error
        if document_id:
            await error_handler.handle_error(
                document_id=document_id,
                stage="preparation",
                error=e
            )
            
        return {
            'error': str(e)
        }

def handle_document_processing(event, context):
    """Lambda handler for AI processing stage."""
    if not ai_processing_service:
        init_services()
        
    try:
        # Get document ID from event
        if 'Records' in event:
            # EventBridge event
            detail = json.loads(event['Records'][0]['body'])
            document_id = detail.get('document_id')
        else:
            # Direct invocation
            document_id = event.get('document_id')
            
        if not document_id:
            raise ValueError("No document ID found in event")
            
        # Process document
        result = await ai_processing_service.process_document(document_id)
        
        return {
            'document_id': document_id,
            'status': 'processed',
            'result': result
        }
        
    except Exception as e:
        logger.error(f"Error in document processing: {str(e)}", exc_info=True)
        
        # Handle error
        if document_id:
            await error_handler.handle_error(
                document_id=document_id,
                stage="processing",
                error=e
            )
            
        return {
            'error': str(e)
        }

def handle_data_integration(event, context):
    """Lambda handler for data integration stage."""
    if not data_integration_service:
        init_services()
        
    try:
        # Get document ID from event
        if 'Records' in event:
            # EventBridge event
            detail = json.loads(event['Records'][0]['body'])
            document_id = detail.get('document_id')
        else:
            # Direct invocation
            document_id = event.get('document_id')
            
        if not document_id:
            raise ValueError("No document ID found in event")
            
        # Process document
        result = await data_integration_service.integrate_data(document_id)
        
        return {
            'document_id': document_id,
            'status': 'integrated',
            'result': result
        }
        
    except Exception as e:
        logger.error(f"Error in data integration: {str(e)}", exc_info=True)
        
        # Handle error
        if document_id:
            await error_handler.handle_error(
                document_id=document_id,
                stage="integration",
                error=e
            )
            
        return {
            'error': str(e)
        }
```

## Best Practices

1. **Idempotent Processing**: Design all pipeline stages to be idempotent to support retries and recovery

2. **Comprehensive Logging**: Implement detailed logging at all stages of the pipeline

3. **Graceful Degradation**: Implement fallback mechanisms for AI model failures

4. **Input Validation**: Validate documents and input data at each stage

5. **Efficient Resource Usage**: Optimize resource usage for cost and performance

6. **Incremental Processing**: Process documents incrementally to handle large files

7. **Monitoring and Alerting**: Implement comprehensive monitoring and alerting

8. **Scalable Design**: Design for independent scaling of pipeline components

## References

- [AWS Lambda Best Practices](https://docs.aws.amazon.com/lambda/latest/dg/best-practices.html)
- [AWS Step Functions for Workflow Management](https://docs.aws.amazon.com/step-functions/latest/dg/welcome.html)
- [Event-Driven Architecture Patterns](https://docs.aws.amazon.com/prescriptive-guidance/latest/modernization-data-persistence/service-per-team.html)
- [Error Handling in Event-Driven Systems](https://aws.amazon.com/blogs/compute/error-handling-patterns-in-amazon-sqs/)
- [OCR Processing Techniques](https://aws.amazon.com/blogs/machine-learning/improving-document-processing-with-amazon-textract-and-amazon-comprehend/)