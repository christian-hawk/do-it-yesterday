# AI Model Management

**Version:** 1.0.0

## Overview

This document describes the AI model management system within the AI Processors platform. It covers the strategies and mechanisms for selecting, configuring, versioning, and monitoring AI models used in document processing.

## Key Principles

1. **Model Flexibility**: Support multiple AI models from different providers
2. **Optimal Selection**: Automatically select the best model for each document type
3. **Version Control**: Track and manage model versions for consistency and traceability
4. **Performance Monitoring**: Continuously evaluate model performance and costs
5. **Graceful Degradation**: Implement fallback mechanisms for reliability

## Model Registry

The model registry serves as the central repository for AI model configurations and metadata.

### Registry Structure

```python
from typing import Dict, Any, Optional, List
from enum import Enum
from datetime import datetime
from pydantic import BaseModel, Field

class ModelProvider(str, Enum):
    """Supported AI model providers."""
    ANTHROPIC = "anthropic"
    OPENAI = "openai"
    GOOGLE = "google"
    CUSTOM = "custom"

class ModelCapability(str, Enum):
    """Capabilities that a model may possess."""
    TEXT_EXTRACTION = "text_extraction"
    TABLE_EXTRACTION = "table_extraction"
    IMAGE_UNDERSTANDING = "image_understanding"
    STRUCTURED_DATA = "structured_data"
    REASONING = "reasoning"
    LANGUAGE_TRANSLATION = "language_translation"

class ModelConfig(BaseModel):
    """Configuration for an AI model."""
    id: str
    name: str
    provider: ModelProvider
    version: str
    capabilities: List[ModelCapability]
    max_tokens: int
    context_window: int
    cost_per_1k_tokens: float
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: Optional[datetime] = None
    active: bool = True
    parameters: Dict[str, Any] = Field(default_factory=dict)
    
    class Config:
        schema_extra = {
            "example": {
                "id": "claude-3-sonnet-20240229",
                "name": "Claude 3 Sonnet",
                "provider": "anthropic",
                "version": "20240229",
                "capabilities": ["text_extraction", "table_extraction", "reasoning"],
                "max_tokens": 200000,
                "context_window": 200000,
                "cost_per_1k_tokens": 0.015,
                "active": True,
                "parameters": {
                    "temperature": 0.2,
                    "top_p": 0.95
                }
            }
        }

class ModelRegistry:
    """Registry of available AI models."""
    
    def __init__(self):
        self.models: Dict[str, ModelConfig] = {}
        self.default_model_id: Optional[str] = None
        
    def register_model(self, model: ModelConfig, is_default: bool = False) -> None:
        """Register a model in the registry."""
        self.models[model.id] = model
        if is_default:
            self.default_model_id = model.id
            
    def get_model(self, model_id: str) -> Optional[ModelConfig]:
        """Get a model by ID."""
        return self.models.get(model_id)
        
    def get_default_model(self) -> Optional[ModelConfig]:
        """Get the default model."""
        if self.default_model_id:
            return self.models.get(self.default_model_id)
        return None
        
    def list_models(self, 
                  provider: Optional[ModelProvider] = None,
                  capability: Optional[ModelCapability] = None,
                  active_only: bool = True) -> List[ModelConfig]:
        """List models with optional filtering."""
        results = list(self.models.values())
        
        if active_only:
            results = [m for m in results if m.active]
            
        if provider:
            results = [m for m in results if m.provider == provider]
            
        if capability:
            results = [m for m in results if capability in m.capabilities]
            
        return results
        
    def update_model(self, model_id: str, updates: Dict[str, Any]) -> Optional[ModelConfig]:
        """Update a model's configuration."""
        if model_id not in self.models:
            return None
            
        model = self.models[model_id]
        
        # Apply updates
        for key, value in updates.items():
            if hasattr(model, key):
                setattr(model, key, value)
                
        model.updated_at = datetime.utcnow()
        return model
```

### Example Registry Initialization

```python
def initialize_model_registry() -> ModelRegistry:
    """Initialize the model registry with supported models."""
    registry = ModelRegistry()
    
    # Register Anthropic models
    registry.register_model(ModelConfig(
        id="claude-3-opus-20240229",
        name="Claude 3 Opus",
        provider=ModelProvider.ANTHROPIC,
        version="20240229",
        capabilities=[
            ModelCapability.TEXT_EXTRACTION,
            ModelCapability.TABLE_EXTRACTION,
            ModelCapability.IMAGE_UNDERSTANDING,
            ModelCapability.REASONING
        ],
        max_tokens=200000,
        context_window=200000,
        cost_per_1k_tokens=0.03,
        parameters={
            "temperature": 0.2,
            "top_p": 0.95,
            "max_response_tokens": 4096
        }
    ))
    
    registry.register_model(ModelConfig(
        id="claude-3-sonnet-20240229",
        name="Claude 3 Sonnet",
        provider=ModelProvider.ANTHROPIC,
        version="20240229",
        capabilities=[
            ModelCapability.TEXT_EXTRACTION,
            ModelCapability.TABLE_EXTRACTION,
            ModelCapability.IMAGE_UNDERSTANDING,
            ModelCapability.REASONING
        ],
        max_tokens=200000,
        context_window=200000,
        cost_per_1k_tokens=0.015,
        parameters={
            "temperature": 0.2,
            "top_p": 0.95,
            "max_response_tokens": 4096
        }
    ), is_default=True)
    
    registry.register_model(ModelConfig(
        id="claude-3-haiku-20240307",
        name="Claude 3 Haiku",
        provider=ModelProvider.ANTHROPIC,
        version="20240307",
        capabilities=[
            ModelCapability.TEXT_EXTRACTION,
            ModelCapability.IMAGE_UNDERSTANDING,
            ModelCapability.REASONING
        ],
        max_tokens=200000,
        context_window=200000,
        cost_per_1k_tokens=0.0025,
        parameters={
            "temperature": 0.3,
            "top_p": 0.95,
            "max_response_tokens": 4096
        }
    ))
    
    # Register OpenAI models
    registry.register_model(ModelConfig(
        id="gpt-4o",
        name="GPT-4o",
        provider=ModelProvider.OPENAI,
        version="2024-05",
        capabilities=[
            ModelCapability.TEXT_EXTRACTION,
            ModelCapability.TABLE_EXTRACTION,
            ModelCapability.IMAGE_UNDERSTANDING,
            ModelCapability.REASONING
        ],
        max_tokens=128000,
        context_window=128000,
        cost_per_1k_tokens=0.01,
        parameters={
            "temperature": 0.2,
            "top_p": 0.95,
            "max_tokens": 4096
        }
    ))
    
    # More models can be registered here...
    
    return registry
```

## Model Selection

The model selection system determines the optimal AI model for processing each document.

### Selection Strategy

```python
from typing import Dict, Any, Optional, List
from enum import Enum

class DocumentType(str, Enum):
    """Types of documents that can be processed."""
    LAB_REPORT = "lab_report"
    CERTIFICATE_OF_ANALYSIS = "certificate_of_analysis"
    SAFETY_DATA_SHEET = "safety_data_sheet"
    QUALITY_CONTROL = "quality_control"
    PRODUCT_SPECIFICATION = "product_specification"
    GENERAL_DOCUMENT = "general_document"

class DocumentComplexity(str, Enum):
    """Complexity levels for documents."""
    SIMPLE = "simple"  # Text-only, standard format
    MEDIUM = "medium"  # Mixed content, standard format
    COMPLEX = "complex"  # Mixed content, complex layout
    VERY_COMPLEX = "very_complex"  # Complex tables, charts, and layout

class ModelSelector:
    """Selects the optimal AI model for document processing."""
    
    def __init__(self, model_registry: ModelRegistry):
        self.model_registry = model_registry
        self.document_type_models: Dict[DocumentType, Dict[DocumentComplexity, str]] = self._initialize_mappings()
        self.client_preferred_models: Dict[str, str] = {}
        
    def _initialize_mappings(self) -> Dict[DocumentType, Dict[DocumentComplexity, str]]:
        """Initialize document type to model mappings."""
        return {
            DocumentType.LAB_REPORT: {
                DocumentComplexity.SIMPLE: "claude-3-haiku-20240307",
                DocumentComplexity.MEDIUM: "claude-3-sonnet-20240229",
                DocumentComplexity.COMPLEX: "claude-3-opus-20240229",
                DocumentComplexity.VERY_COMPLEX: "claude-3-opus-20240229",
            },
            DocumentType.CERTIFICATE_OF_ANALYSIS: {
                DocumentComplexity.SIMPLE: "claude-3-haiku-20240307",
                DocumentComplexity.MEDIUM: "claude-3-sonnet-20240229",
                DocumentComplexity.COMPLEX: "claude-3-opus-20240229",
                DocumentComplexity.VERY_COMPLEX: "claude-3-opus-20240229",
            },
            # Additional document types...
            DocumentType.GENERAL_DOCUMENT: {
                DocumentComplexity.SIMPLE: "claude-3-haiku-20240307",
                DocumentComplexity.MEDIUM: "claude-3-sonnet-20240229",
                DocumentComplexity.COMPLEX: "claude-3-sonnet-20240229",
                DocumentComplexity.VERY_COMPLEX: "claude-3-opus-20240229",
            },
        }
        
    def register_client_preferred_model(self, client_id: str, model_id: str) -> None:
        """Register a client's preferred model."""
        if self.model_registry.get_model(model_id):
            self.client_preferred_models[client_id] = model_id
            
    def select_model(self, 
                    document_type: DocumentType,
                    document_complexity: DocumentComplexity,
                    client_id: Optional[str] = None,
                    document_size: Optional[int] = None) -> ModelConfig:
        """
        Select the optimal model for document processing.
        
        Args:
            document_type: The type of document
            document_complexity: The complexity of the document
            client_id: Optional client ID for client-specific preferences
            document_size: Optional document size in bytes
            
        Returns:
            The selected model configuration
        """
        # Check for client-specific model preference
        if client_id and client_id in self.client_preferred_models:
            preferred_model_id = self.client_preferred_models[client_id]
            preferred_model = self.model_registry.get_model(preferred_model_id)
            if preferred_model and preferred_model.active:
                return preferred_model
        
        # Select model based on document type and complexity
        model_id = self.document_type_models.get(
            document_type, 
            self.document_type_models[DocumentType.GENERAL_DOCUMENT]
        ).get(
            document_complexity,
            self.document_type_models[DocumentType.GENERAL_DOCUMENT][DocumentComplexity.MEDIUM]
        )
        
        # Get the selected model
        model = self.model_registry.get_model(model_id)
        
        # Fallback to default model if selected model is not available
        if not model or not model.active:
            model = self.model_registry.get_default_model()
            
        # If still no model, use the first active model
        if not model:
            active_models = self.model_registry.list_models(active_only=True)
            if active_models:
                model = active_models[0]
            else:
                raise ValueError("No active models available in the registry")
                
        return model
```

### Document Complexity Analysis

```python
import re
from typing import Dict, Any, Optional, List, Tuple

class ComplexityAnalyzer:
    """Analyzes document complexity for model selection."""
    
    def analyze_complexity(self, document: bytes, metadata: Dict[str, Any]) -> DocumentComplexity:
        """
        Analyze document complexity based on content and metadata.
        
        Args:
            document: The document content as bytes
            metadata: Document metadata including type, size, etc.
            
        Returns:
            The document complexity level
        """
        # Get document text if available
        document_text = metadata.get("text", "")
        
        # Features to consider for complexity analysis
        features = {
            "page_count": metadata.get("page_count", 1),
            "has_tables": self._detect_tables(document, document_text),
            "has_images": metadata.get("has_images", False),
            "has_charts": metadata.get("has_charts", False),
            "language_complexity": self._analyze_language_complexity(document_text),
            "structure_complexity": self._analyze_structure_complexity(document, metadata),
        }
        
        # Calculate complexity score
        score = 0
        
        # Page count factor
        if features["page_count"] > 20:
            score += 3
        elif features["page_count"] > 10:
            score += 2
        elif features["page_count"] > 5:
            score += 1
            
        # Content factors
        if features["has_tables"]:
            score += 2
        if features["has_images"]:
            score += 1
        if features["has_charts"]:
            score += 2
            
        # Language complexity
        score += features["language_complexity"]
        
        # Structure complexity
        score += features["structure_complexity"]
        
        # Map score to complexity level
        if score <= 2:
            return DocumentComplexity.SIMPLE
        elif score <= 5:
            return DocumentComplexity.MEDIUM
        elif score <= 8:
            return DocumentComplexity.COMPLEX
        else:
            return DocumentComplexity.VERY_COMPLEX
            
    def _detect_tables(self, document: bytes, text: str) -> bool:
        """Detect if the document contains tables."""
        # Simple heuristic: look for patterns that suggest tables
        table_indicators = [
            r"\|\s*\w+\s*\|",  # Markdown-style tables
            r"[+\-]{3,}[+\-]*",  # ASCII tables
            r"\b(table|tables)\b",  # Table references
        ]
        
        for pattern in table_indicators:
            if re.search(pattern, text, re.IGNORECASE):
                return True
                
        return False
        
    def _analyze_language_complexity(self, text: str) -> int:
        """Analyze the complexity of language in the document."""
        if not text:
            return 0
            
        # Simple heuristics for language complexity
        long_word_count = len(re.findall(r'\b\w{10,}\b', text))
        sentence_count = len(re.findall(r'[.!?]+', text)) or 1
        
        # Calculate average sentence length
        words = re.findall(r'\b\w+\b', text)
        avg_sentence_length = len(words) / sentence_count
        
        # Calculate complexity score
        score = 0
        
        if long_word_count > len(words) * 0.1:
            score += 1
            
        if avg_sentence_length > 25:
            score += 2
        elif avg_sentence_length > 15:
            score += 1
            
        return score
        
    def _analyze_structure_complexity(self, document: bytes, metadata: Dict[str, Any]) -> int:
        """Analyze the structural complexity of the document."""
        # Simple score based on metadata
        score = 0
        
        if metadata.get("has_toc", False):
            score += 1
            
        if metadata.get("has_multiple_sections", False):
            score += 1
            
        if metadata.get("has_footnotes", False):
            score += 1
            
        return score
```

## Provider Integration

The AI provider integration system manages connections to different AI service providers.

### Provider Interface

```python
from abc import ABC, abstractmethod
from typing import Dict, Any, Optional, List, Union
import logging
import json

class AIProvider(ABC):
    """Abstract base class for AI service providers."""
    
    def __init__(self, api_key: str, logger: Optional[logging.Logger] = None):
        self.api_key = api_key
        self.logger = logger or logging.getLogger(self.__class__.__name__)
        
    @abstractmethod
    async def process_document(self, 
                              document: bytes,
                              model_config: ModelConfig,
                              prompt_template: str,
                              parameters: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        """
        Process a document using the AI provider's models.
        
        Args:
            document: The document content as bytes
            model_config: The model configuration to use
            prompt_template: The prompt template to use
            parameters: Optional additional parameters
            
        Returns:
            The processing results
        """
        pass
        
    @abstractmethod
    async def get_available_models(self) -> List[Dict[str, Any]]:
        """Get available models from the provider."""
        pass
        
    def _handle_error(self, error: Exception, document_id: Optional[str] = None) -> Dict[str, Any]:
        """Handle and log provider errors."""
        self.logger.error(
            f"AI provider error: {str(error)}",
            extra={"document_id": document_id, "provider": self.__class__.__name__}
        )
        return {
            "error": str(error),
            "provider": self.__class__.__name__,
            "success": False
        }
```

### Anthropic Provider Implementation

```python
import anthropic
from anthropic.types import MessageParam
import base64
import json
from typing import Dict, Any, Optional, List

class AnthropicProvider(AIProvider):
    """Integration with Anthropic Claude models."""
    
    def __init__(self, api_key: str, logger: Optional[logging.Logger] = None):
        super().__init__(api_key, logger)
        self.client = anthropic.Anthropic(api_key=api_key)
        
    async def process_document(self,
                              document: bytes,
                              model_config: ModelConfig,
                              prompt_template: str,
                              parameters: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        """Process a document using Anthropic Claude."""
        try:
            # Prepare parameters
            params = {
                "temperature": 0.2,
                "max_tokens": 4096,
                "top_p": 0.95,
            }
            
            # Update with model-specific parameters
            if model_config.parameters:
                params.update(model_config.parameters)
                
            # Update with request-specific parameters
            if parameters:
                params.update(parameters)
                
            # Prepare document content
            content_parts: List[MessageParam] = []
            
            # Add prompt text
            content_parts.append({
                "type": "text",
                "text": prompt_template
            })
            
            # Add document as image if it's a PDF, PNG, JPG, etc.
            mime_type = self._detect_mime_type(document)
            if mime_type.startswith("image/") or mime_type == "application/pdf":
                content_parts.append({
                    "type": "image",
                    "source": {
                        "type": "base64",
                        "media_type": mime_type,
                        "data": base64.b64encode(document).decode('utf-8')
                    }
                })
            else:
                # For text documents, add as text
                try:
                    doc_text = document.decode('utf-8')
                    content_parts.append({
                        "type": "text",
                        "text": doc_text
                    })
                except UnicodeDecodeError:
                    # If not valid UTF-8, encode as base64
                    content_parts.append({
                        "type": "text",
                        "text": f"[Binary document: {base64.b64encode(document[:100]).decode('utf-8')}...]"
                    })
            
            # Call Claude API
            start_time = time.time()
            response = self.client.messages.create(
                model=model_config.id,
                max_tokens=params["max_tokens"],
                temperature=params["temperature"],
                top_p=params["top_p"],
                messages=[{
                    "role": "user",
                    "content": content_parts
                }]
            )
            processing_time = time.time() - start_time
            
            # Parse the response
            content = "".join([c.text for c in response.content if c.type == "text"])
            
            # Try to extract JSON from the response
            try:
                # Look for JSON blocks
                json_match = re.search(r'```(?:json)?\s*([\s\S]*?)\s*```', content)
                if json_match:
                    extracted_json = json_match.group(1)
                    result = json.loads(extracted_json)
                else:
                    # Try parsing the whole response
                    result = json.loads(content)
            except (json.JSONDecodeError, ValueError):
                # If not valid JSON, return text response
                result = {"text": content}
                
            # Add metadata
            result["metadata"] = {
                "model": model_config.id,
                "provider": "anthropic",
                "processing_time": processing_time,
                "tokens": {
                    "input": response.usage.input_tokens,
                    "output": response.usage.output_tokens,
                    "total": response.usage.input_tokens + response.usage.output_tokens
                }
            }
            
            return {
                "result": result,
                "success": True,
                "provider": "anthropic",
                "model": model_config.id
            }
            
        except Exception as e:
            return self._handle_error(e)
            
    async def get_available_models(self) -> List[Dict[str, Any]]:
        """Get available models from Anthropic."""
        try:
            # Anthropic doesn't have a models endpoint yet,
            # so we'll return a static list of supported models
            return [
                {
                    "id": "claude-3-opus-20240229",
                    "name": "Claude 3 Opus",
                    "version": "20240229",
                    "provider": "anthropic"
                },
                {
                    "id": "claude-3-sonnet-20240229",
                    "name": "Claude 3 Sonnet",
                    "version": "20240229",
                    "provider": "anthropic"
                },
                {
                    "id": "claude-3-haiku-20240307",
                    "name": "Claude 3 Haiku",
                    "version": "20240307",
                    "provider": "anthropic"
                }
            ]
        except Exception as e:
            self.logger.error(f"Error getting Anthropic models: {str(e)}")
            return []
            
    def _detect_mime_type(self, document: bytes) -> str:
        """Detect the MIME type of a document."""
        if document.startswith(b'%PDF'):
            return 'application/pdf'
        elif document.startswith(b'\x89PNG\r\n\x1a\n'):
            return 'image/png'
        elif document.startswith(b'\xff\xd8'):
            return 'image/jpeg'
        elif document.startswith(b'GIF87a') or document.startswith(b'GIF89a'):
            return 'image/gif'
        else:
            # Default to plain text
            return 'text/plain'
```

## Prompt Management

The prompt management system handles the creation and versioning of prompts for AI models.

### Prompt Template Structure

```python
from typing import Dict, Any, Optional, List
from datetime import datetime
from pydantic import BaseModel, Field
import jinja2
import uuid

class PromptTemplate(BaseModel):
    """Model for AI prompt templates."""
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    description: str
    document_type: DocumentType
    template: str
    version: str
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: Optional[datetime] = None
    active: bool = True
    parameters: Dict[str, Any] = Field(default_factory=dict)
    
    def render(self, context: Dict[str, Any]) -> str:
        """Render the prompt template with the given context."""
        template = jinja2.Template(self.template)
        return template.render(**context)

class PromptTemplateRepository:
    """Repository for managing prompt templates."""
    
    def __init__(self):
        self.templates: Dict[str, PromptTemplate] = {}
        self.document_type_templates: Dict[DocumentType, str] = {}
        
    def add_template(self, template: PromptTemplate, is_default_for_type: bool = False) -> None:
        """Add a template to the repository."""
        self.templates[template.id] = template
        
        if is_default_for_type:
            self.document_type_templates[template.document_type] = template.id
            
    def get_template(self, template_id: str) -> Optional[PromptTemplate]:
        """Get a template by ID."""
        return self.templates.get(template_id)
        
    def get_template_for_document_type(self, document_type: DocumentType) -> Optional[PromptTemplate]:
        """Get the default template for a document type."""
        template_id = self.document_type_templates.get(document_type)
        if template_id:
            return self.templates.get(template_id)
        return None
        
    def update_template(self, template_id: str, updates: Dict[str, Any]) -> Optional[PromptTemplate]:
        """Update a template."""
        if template_id not in self.templates:
            return None
            
        template = self.templates[template_id]
        
        # Apply updates
        for key, value in updates.items():
            if hasattr(template, key):
                setattr(template, key, value)
                
        template.updated_at = datetime.utcnow()
        return template
```

### Example Prompt Templates

```python
def initialize_prompt_templates() -> PromptTemplateRepository:
    """Initialize the prompt template repository with default templates."""
    repository = PromptTemplateRepository()
    
    # Lab Report Template
    lab_report_template = PromptTemplate(
        name="Lab Report Extraction",
        description="Template for extracting data from laboratory test reports",
        document_type=DocumentType.LAB_REPORT,
        version="1.0.0",
        template="""
        You are an AI assistant specialized in extracting structured data from pharmaceutical laboratory test reports.
        
        Please analyze the provided document and extract the following information in JSON format:
        
        1. Sample information:
           - Sample ID
           - Sample name
           - Sample type
           - Batch/Lot number
           - Sampling date
           
        2. Test information:
           - Test name
           - Test method
           - Test date
           - Test result (including value and unit where applicable)
           - Acceptance criteria
           - Result status (Pass/Fail)
           
        3. Laboratory information:
           - Lab name
           - Lab location
           - Analyst name
           - Approval signature
           
        4. Additional metadata:
           - Document date
           - Document ID/reference number
           - Product name (if different from sample name)
           - Client name (if present)
           
        Format your response as a valid JSON object with the following structure:
        ```json
        {
          "sample": {
            "id": "string or null",
            "name": "string or null",
            "type": "string or null",
            "batch_number": "string or null",
            "sampling_date": "ISO date string or null"
          },
          "tests": [
            {
              "name": "string",
              "method": "string or null",
              "date": "ISO date string or null",
              "result": {
                "value": "string or number",
                "unit": "string or null"
              },
              "acceptance_criteria": "string or null",
              "status": "string (Pass/Fail/Not Applicable)"
            }
          ],
          "laboratory": {
            "name": "string or null",
            "location": "string or null",
            "analyst": "string or null",
            "approval_signature": "string or null"
          },
          "metadata": {
            "document_date": "ISO date string or null",
            "document_id": "string or null",
            "product_name": "string or null",
            "client_name": "string or null"
          }
        }
        ```
        
        Important instructions:
        - Include ONLY the JSON in your response, without any additional text.
        - Use "null" for missing information rather than empty strings.
        - Extract all dates in ISO format (YYYY-MM-DD).
        - If there are multiple tests, include all of them in the "tests" array.
        - If you're unsure about a value, use null.
        - Do NOT make up information that is not present in the document.
        
        {% if client_specific_instructions %}
        Client-specific instructions:
        {{ client_specific_instructions }}
        {% endif %}
        """
    )
    
    # Certificate of Analysis Template
    coa_template = PromptTemplate(
        name="Certificate of Analysis Extraction",
        description="Template for extracting data from certificates of analysis",
        document_type=DocumentType.CERTIFICATE_OF_ANALYSIS,
        version="1.0.0",
        template="""
        You are an AI assistant specialized in extracting structured data from pharmaceutical Certificates of Analysis (CoA).
        
        Please analyze the provided Certificate of Analysis and extract the following information in JSON format:
        
        1. Product information:
           - Product name
           - Catalog/Product number
           - Batch/Lot number
           - Manufacturing date
           - Expiry date
           - Storage conditions
           
        2. Specifications and results:
           - Test name
           - Specification/Acceptance criteria
           - Result (including value and unit where applicable)
           - Method/Reference
           - Status (Pass/Fail)
           
        3. Authorization information:
           - QC approval name
           - QC approval date
           - QA approval name
           - QA approval date
           
        4. Additional metadata:
           - Manufacturer name
           - Manufacturer address
           - Certificate issuance date
           - Certificate ID/reference number
           
        Format your response as a valid JSON object with the following structure:
        ```json
        {
          "product": {
            "name": "string or null",
            "catalog_number": "string or null",
            "batch_number": "string or null",
            "manufacturing_date": "ISO date string or null",
            "expiry_date": "ISO date string or null",
            "storage_conditions": "string or null"
          },
          "specifications": [
            {
              "test": "string",
              "specification": "string or null",
              "result": {
                "value": "string or number",
                "unit": "string or null"
              },
              "method": "string or null",
              "status": "string (Pass/Fail/Not Applicable)"
            }
          ],
          "authorization": {
            "qc_name": "string or null",
            "qc_date": "ISO date string or null",
            "qa_name": "string or null",
            "qa_date": "ISO date string or null"
          },
          "metadata": {
            "manufacturer_name": "string or null",
            "manufacturer_address": "string or null",
            "certificate_date": "ISO date string or null",
            "certificate_id": "string or null"
          }
        }
        ```
        
        Important instructions:
        - Include ONLY the JSON in your response, without any additional text.
        - Use "null" for missing information rather than empty strings.
        - Extract all dates in ISO format (YYYY-MM-DD).
        - If there are multiple test specifications, include all of them in the "specifications" array.
        - If you're unsure about a value, use null.
        - Do NOT make up information that is not present in the document.
        
        {% if client_specific_instructions %}
        Client-specific instructions:
        {{ client_specific_instructions }}
        {% endif %}
        """
    )
    
    # Register templates
    repository.add_template(lab_report_template, is_default_for_type=True)
    repository.add_template(coa_template, is_default_for_type=True)
    
    # Additional templates can be registered here...
    
    return repository
```

## Performance Monitoring

The performance monitoring system tracks and analyzes AI model performance.

### Metrics Tracking

```python
from typing import Dict, Any, Optional, List
from datetime import datetime
from pydantic import BaseModel, Field
import statistics
import uuid

class ModelPerformanceMetric(BaseModel):
    """Model for tracking AI model performance metrics."""
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    model_id: str
    document_type: DocumentType
    processing_time: float
    token_count: int
    input_token_count: int
    output_token_count: int
    estimated_cost: float
    success: bool
    error_message: Optional[str] = None
    metadata: Dict[str, Any] = Field(default_factory=dict)
    timestamp: datetime = Field(default_factory=datetime.utcnow)

class ModelPerformanceTracker:
    """Tracks and analyzes AI model performance."""
    
    def __init__(self, model_registry: ModelRegistry):
        self.model_registry = model_registry
        self.metrics: List[ModelPerformanceMetric] = []
        
    def record_performance(self, metric: ModelPerformanceMetric) -> None:
        """Record a performance metric."""
        self.metrics.append(metric)
        
    def get_metrics_for_model(self, model_id: str) -> List[ModelPerformanceMetric]:
        """Get metrics for a specific model."""
        return [m for m in self.metrics if m.model_id == model_id]
        
    def get_metrics_for_document_type(self, document_type: DocumentType) -> List[ModelPerformanceMetric]:
        """Get metrics for a specific document type."""
        return [m for m in self.metrics if m.document_type == document_type]
        
    def get_average_processing_time(self, model_id: str, document_type: Optional[DocumentType] = None) -> float:
        """Get the average processing time for a model."""
        metrics = self.get_metrics_for_model(model_id)
        
        if document_type:
            metrics = [m for m in metrics if m.document_type == document_type]
            
        if not metrics:
            return 0.0
            
        return statistics.mean(m.processing_time for m in metrics)
        
    def get_success_rate(self, model_id: str, document_type: Optional[DocumentType] = None) -> float:
        """Get the success rate for a model."""
        metrics = self.get_metrics_for_model(model_id)
        
        if document_type:
            metrics = [m for m in metrics if m.document_type == document_type]
            
        if not metrics:
            return 0.0
            
        return sum(1 for m in metrics if m.success) / len(metrics)
        
    def get_average_cost(self, model_id: str, document_type: Optional[DocumentType] = None) -> float:
        """Get the average cost for a model."""
        metrics = self.get_metrics_for_model(model_id)
        
        if document_type:
            metrics = [m for m in metrics if m.document_type == document_type]
            
        if not metrics:
            return 0.0
            
        return statistics.mean(m.estimated_cost for m in metrics)
        
    def get_performance_summary(self) -> Dict[str, Dict[str, Any]]:
        """Get a summary of model performance."""
        summary = {}
        
        # Group metrics by model
        for model in self.model_registry.list_models():
            model_id = model.id
            model_metrics = self.get_metrics_for_model(model_id)
            
            if not model_metrics:
                continue
                
            # Calculate statistics
            success_rate = self.get_success_rate(model_id)
            avg_processing_time = self.get_average_processing_time(model_id)
            avg_cost = self.get_average_cost(model_id)
            
            # Calculate by document type
            document_type_stats = {}
            for doc_type in DocumentType:
                type_metrics = [m for m in model_metrics if m.document_type == doc_type]
                
                if not type_metrics:
                    continue
                    
                type_success_rate = sum(1 for m in type_metrics if m.success) / len(type_metrics)
                type_avg_time = statistics.mean(m.processing_time for m in type_metrics)
                type_avg_cost = statistics.mean(m.estimated_cost for m in type_metrics)
                
                document_type_stats[doc_type] = {
                    "success_rate": type_success_rate,
                    "avg_processing_time": type_avg_time,
                    "avg_cost": type_avg_cost,
                    "sample_count": len(type_metrics)
                }
            
            # Add to summary
            summary[model_id] = {
                "model_name": model.name,
                "provider": model.provider,
                "overall": {
                    "success_rate": success_rate,
                    "avg_processing_time": avg_processing_time,
                    "avg_cost": avg_cost,
                    "sample_count": len(model_metrics)
                },
                "by_document_type": document_type_stats
            }
            
        return summary
```

## Fallback Mechanisms

The fallback system ensures graceful handling of model failures.

### Fallback Strategy

```python
from typing import Dict, Any, Optional, List, Tuple
from enum import Enum
import time

class FallbackStrategy(str, Enum):
    """Strategy for handling model fallbacks."""
    RETRY_SAME_MODEL = "retry_same_model"
    RETRY_ALTERNATIVE_MODEL = "retry_alternative_model"
    STOP_ON_FAILURE = "stop_on_failure"

class FallbackHandler:
    """Handles fallbacks for AI model processing."""
    
    def __init__(self, model_registry: ModelRegistry):
        self.model_registry = model_registry
        self.max_retries = 3
        self.retry_delay = 2.0  # seconds
        
    async def process_with_fallback(self,
                                   document: bytes,
                                   primary_model: ModelConfig,
                                   provider: AIProvider,
                                   prompt_template: str,
                                   parameters: Optional[Dict[str, Any]] = None,
                                   fallback_strategy: FallbackStrategy = FallbackStrategy.RETRY_ALTERNATIVE_MODEL) -> Dict[str, Any]:
        """
        Process a document with fallback handling.
        
        Args:
            document: The document to process
            primary_model: The primary model to use
            provider: The AI provider to use
            prompt_template: The prompt template to use
            parameters: Optional additional parameters
            fallback_strategy: The fallback strategy to use
            
        Returns:
            The processing results with fallback information
        """
        retries = 0
        current_model = primary_model
        results = None
        fallback_info = {
            "attempted_models": [primary_model.id],
            "retry_count": 0
        }
        
        while retries <= self.max_retries:
            # Attempt processing
            results = await provider.process_document(
                document=document,
                model_config=current_model,
                prompt_template=prompt_template,
                parameters=parameters
            )
            
            # Check if successful
            if results.get("success", False):
                if retries > 0:
                    results["fallback_info"] = fallback_info
                return results
                
            # Handle fallback based on strategy
            retries += 1
            fallback_info["retry_count"] = retries
            
            if retries > self.max_retries:
                break
                
            if fallback_strategy == FallbackStrategy.STOP_ON_FAILURE:
                break
                
            elif fallback_strategy == FallbackStrategy.RETRY_SAME_MODEL:
                # Retry with same model after delay
                time.sleep(self.retry_delay)
                continue
                
            elif fallback_strategy == FallbackStrategy.RETRY_ALTERNATIVE_MODEL:
                # Select an alternative model
                alternative_model = self._select_alternative_model(current_model, fallback_info["attempted_models"])
                
                if alternative_model:
                    current_model = alternative_model
                    fallback_info["attempted_models"].append(alternative_model.id)
                    time.sleep(self.retry_delay)
                else:
                    # No alternative model available
                    break
        
        # If all retries failed, return the last result with fallback info
        if results:
            results["fallback_info"] = fallback_info
            return results
            
        # If no results at all, return an error
        return {
            "success": False,
            "error": "All processing attempts failed",
            "fallback_info": fallback_info
        }
        
    def _select_alternative_model(self, current_model: ModelConfig, attempted_models: List[str]) -> Optional[ModelConfig]:
        """Select an alternative model for fallback."""
        # Get all active models with similar capabilities
        active_models = self.model_registry.list_models(
            provider=current_model.provider,
            active_only=True
        )
        
        # Filter out already attempted models
        available_models = [m for m in active_models if m.id not in attempted_models]
        
        if not available_models:
            # Try models from different providers
            active_models = self.model_registry.list_models(active_only=True)
            available_models = [m for m in active_models if m.id not in attempted_models]
            
        if not available_models:
            return None
            
        # Sort by cost (prefer less expensive models for fallback)
        available_models.sort(key=lambda m: m.cost_per_1k_tokens)
        
        return available_models[0]
```

## Integration Example

```python
async def process_document(
    document_id: str,
    model_registry: ModelRegistry,
    model_selector: ModelSelector,
    prompt_repository: PromptTemplateRepository,
    ai_providers: Dict[ModelProvider, AIProvider],
    fallback_handler: FallbackHandler,
    performance_tracker: ModelPerformanceTracker
) -> Dict[str, Any]:
    """
    Process a document using AI models with complete integration.
    
    Args:
        document_id: The ID of the document to process
        model_registry: The model registry
        model_selector: The model selector
        prompt_repository: The prompt template repository
        ai_providers: The AI providers
        fallback_handler: The fallback handler
        performance_tracker: The performance tracker
        
    Returns:
        The processing results
    """
    try:
        # Get document metadata
        document_metadata = await document_repository.get_document_metadata(document_id)
        if not document_metadata:
            raise ValueError(f"Document not found: {document_id}")
            
        # Get document content
        document_content = await document_repository.get_document_content(document_id)
        
        # Analyze document complexity
        complexity_analyzer = ComplexityAnalyzer()
        complexity = complexity_analyzer.analyze_complexity(document_content, document_metadata)
        
        # Select the optimal model
        document_type = DocumentType(document_metadata.get("document_type", "general_document"))
        client_id = document_metadata.get("client_id")
        
        selected_model = model_selector.select_model(
            document_type=document_type,
            document_complexity=complexity,
            client_id=client_id,
            document_size=len(document_content)
        )
        
        # Get the prompt template
        prompt_template = prompt_repository.get_template_for_document_type(document_type)
        if not prompt_template:
            raise ValueError(f"No prompt template found for document type: {document_type}")
            
        # Prepare context for prompt rendering
        context = {
            "document_id": document_id,
            "client_id": client_id,
            "client_specific_instructions": document_metadata.get("client_specific_instructions", "")
        }
        
        # Render the prompt
        rendered_prompt = prompt_template.render(context)
        
        # Get the appropriate provider
        provider = ai_providers.get(selected_model.provider)
        if not provider:
            raise ValueError(f"No provider found for model provider: {selected_model.provider}")
            
        # Process the document with fallback handling
        start_time = time.time()
        result = await fallback_handler.process_with_fallback(
            document=document_content,
            primary_model=selected_model,
            provider=provider,
            prompt_template=rendered_prompt
        )
        processing_time = time.time() - start_time
        
        # Track performance
        performance_metric = ModelPerformanceMetric(
            model_id=selected_model.id,
            document_type=document_type,
            processing_time=processing_time,
            token_count=result.get("metadata", {}).get("tokens", {}).get("total", 0),
            input_token_count=result.get("metadata", {}).get("tokens", {}).get("input", 0),
            output_token_count=result.get("metadata", {}).get("tokens", {}).get("output", 0),
            estimated_cost=calculate_cost(selected_model, result),
            success=result.get("success", False),
            error_message=result.get("error"),
            metadata={
                "document_id": document_id,
                "complexity": complexity,
                "fallback_info": result.get("fallback_info", {})
            }
        )
        
        performance_tracker.record_performance(performance_metric)
        
        # Update document metadata with processing information
        await document_repository.update_document_metadata(document_id, {
            "processing_status": "completed" if result.get("success", False) else "failed",
            "processing_model": selected_model.id,
            "processing_time": processing_time,
            "processing_timestamp": datetime.utcnow().isoformat()
        })
        
        # Store processing results
        if result.get("success", False):
            await document_repository.store_processing_results(
                document_id=document_id,
                results=result.get("result", {})
            )
            
        return result
        
    except Exception as e:
        logger.error(f"Error processing document: {str(e)}", document_id=document_id, exc_info=True)
        return {
            "success": False,
            "error": str(e)
        }
```

## Best Practices

1. **Regular Evaluation**: Regularly evaluate AI model performance to identify optimal models for each document type

2. **Cost Optimization**: Balance performance and cost by selecting appropriate models based on document complexity

3. **Prompt Versioning**: Version prompt templates and track which version was used for each processing job

4. **Performance Monitoring**: Monitor model performance metrics to guide model selection and optimization

5. **Graceful Degradation**: Implement robust fallback mechanisms to handle model failures

6. **Continuous Improvement**: Use performance data to continuously refine model selection strategies

7. **Provider Redundancy**: Support multiple AI providers to mitigate single provider outages

8. **Caching**: Cache model responses for similar documents to improve performance and reduce costs

## References

- [Anthropic Claude API Documentation](https://docs.anthropic.com/claude/reference/getting-started-with-the-api)
- [OpenAI API Documentation](https://platform.openai.com/docs/api-reference)
- [Google Vertex AI Documentation](https://cloud.google.com/vertex-ai/docs)
- [AWS Parameter Store Best Practices](https://docs.aws.amazon.com/systems-manager/latest/userguide/parameter-store-best-practices.html)
- [Python Type Hints Documentation](https://docs.python.org/3/library/typing.html)
- [Pydantic Documentation](https://docs.pydantic.dev/)