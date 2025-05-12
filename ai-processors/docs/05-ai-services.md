# AI Services

**Version**: 1.0.0

## Overview

This document describes the AI services architecture in the ai-processors system, which provides a standardized way to interact with various AI models and providers. The AI services layer abstracts the complexities of working with different AI providers, offering a consistent interface for all AI operations across the system.

## Key Principles

1. **Provider Agnosticism**: The system should be able to work with any AI provider with minimal code changes
2. **Consistent Interface**: All AI interactions should follow a consistent pattern regardless of the underlying provider
3. **Fallback Mechanisms**: Services should support graceful degradation and fallback to alternative models
4. **Cost Optimization**: Intelligent selection of models based on task requirements and budget constraints
5. **Performance Monitoring**: Comprehensive tracking of model performance, latency, and cost
6. **Versioning Support**: Clear versioning of models and prompt templates for reproducibility

## Components

### Service Registry

The AI Service Registry maintains a catalog of available AI providers and models, their capabilities, and configuration settings:

```python
class AIServiceRegistry:
    """Registry of available AI services and models."""
    
    def __init__(self):
        self._services = {}
        self._default_service = None
        
    def register_service(self, name: str, service: "AIService", is_default: bool = False) -> None:
        """Register an AI service provider."""
        self._services[name] = service
        if is_default:
            self._default_service = name
            
    def get_service(self, name: str = None) -> "AIService":
        """Get a specific AI service by name or the default service."""
        if name is None:
            if self._default_service is None:
                raise ValueError("No default service configured")
            return self._services[self._default_service]
        
        if name not in self._services:
            raise ValueError(f"Service '{name}' not registered")
        
        return self._services[name]
    
    def list_services(self) -> list[str]:
        """List all registered service names."""
        return list(self._services.keys())
    
    def list_models(self, service_name: str = None) -> list[dict]:
        """List all available models for a service or across all services."""
        if service_name:
            return self.get_service(service_name).list_models()
        
        all_models = []
        for name, service in self._services.items():
            models = service.list_models()
            for model in models:
                model["service"] = name
            all_models.extend(models)
            
        return all_models
```

### Base AI Service Interface

All AI service implementations inherit from a common base class that defines the standard interface:

```python
from abc import ABC, abstractmethod
from typing import Any, Dict, List, Optional, Union
import logging

class AIService(ABC):
    """Base class for all AI service providers."""
    
    def __init__(self, config: Dict[str, Any]):
        """
        Initialize the AI service with configuration.
        
        Args:
            config: Dictionary containing service configuration
        """
        self.config = config
        self.logger = logging.getLogger(f"ai_service.{self.__class__.__name__}")
        
    @abstractmethod
    def list_models(self) -> List[Dict[str, Any]]:
        """
        List all available models from this provider.
        
        Returns:
            List of dictionaries containing model information
        """
        pass
    
    @abstractmethod
    async def generate_text(
        self,
        prompt: str,
        model: str,
        max_tokens: Optional[int] = None,
        temperature: float = 0.7,
        stop_sequences: Optional[List[str]] = None,
        **kwargs
    ) -> Dict[str, Any]:
        """
        Generate text using the specified model.
        
        Args:
            prompt: The prompt to send to the model
            model: The model identifier to use
            max_tokens: Maximum number of tokens to generate
            temperature: Sampling temperature (0-1)
            stop_sequences: Optional list of sequences that will stop generation
            **kwargs: Additional provider-specific parameters
            
        Returns:
            Dictionary containing the generated text and metadata
        """
        pass
    
    @abstractmethod
    async def embed_text(
        self,
        text: Union[str, List[str]],
        model: str,
        **kwargs
    ) -> Dict[str, Any]:
        """
        Generate embeddings for the provided text.
        
        Args:
            text: Text or list of texts to embed
            model: The model identifier to use
            **kwargs: Additional provider-specific parameters
            
        Returns:
            Dictionary containing the embeddings and metadata
        """
        pass
    
    @abstractmethod
    async def process_document(
        self,
        document: bytes,
        model: str,
        prompt: Optional[str] = None,
        **kwargs
    ) -> Dict[str, Any]:
        """
        Process a document using the model.
        
        Args:
            document: Binary document data
            model: The model identifier to use
            prompt: Optional prompt for document processing
            **kwargs: Additional provider-specific parameters
            
        Returns:
            Dictionary containing the processing results and metadata
        """
        pass
```

### Provider-Specific Implementations

#### Claude Service

```python
import anthropic
from typing import Any, Dict, List, Optional, Union
import base64
import json

from .base import AIService

class ClaudeService(AIService):
    """Anthropic Claude service implementation."""
    
    def __init__(self, config: Dict[str, Any]):
        super().__init__(config)
        self.client = anthropic.Anthropic(api_key=config["api_key"])
        
    def list_models(self) -> List[Dict[str, Any]]:
        """List available Claude models."""
        return [
            {
                "id": "claude-3-opus-20240229",
                "name": "Claude 3 Opus",
                "capabilities": ["text", "vision", "document"],
                "context_window": 200000,
                "max_tokens": 4096
            },
            {
                "id": "claude-3-sonnet-20240229",
                "name": "Claude 3 Sonnet",
                "capabilities": ["text", "vision", "document"],
                "context_window": 180000,
                "max_tokens": 4096
            },
            {
                "id": "claude-3-haiku-20240307",
                "name": "Claude 3 Haiku",
                "capabilities": ["text", "vision", "document"],
                "context_window": 150000,
                "max_tokens": 4096
            }
        ]
    
    async def generate_text(
        self,
        prompt: str,
        model: str = "claude-3-sonnet-20240229",
        max_tokens: Optional[int] = 1024,
        temperature: float = 0.7,
        stop_sequences: Optional[List[str]] = None,
        **kwargs
    ) -> Dict[str, Any]:
        """Generate text using Claude."""
        try:
            message = self.client.messages.create(
                model=model,
                max_tokens=max_tokens,
                temperature=temperature,
                stop_sequences=stop_sequences,
                messages=[{"role": "user", "content": prompt}],
                **kwargs
            )
            
            return {
                "text": message.content[0].text,
                "model": model,
                "usage": {
                    "prompt_tokens": message.usage.input_tokens,
                    "completion_tokens": message.usage.output_tokens,
                    "total_tokens": message.usage.input_tokens + message.usage.output_tokens
                },
                "metadata": {
                    "message_id": message.id,
                    "model_version": model
                }
            }
        except Exception as e:
            self.logger.error(f"Error generating text with Claude: {str(e)}")
            raise
    
    async def embed_text(
        self,
        text: Union[str, List[str]],
        model: str = "claude-3-sonnet-20240229",
        **kwargs
    ) -> Dict[str, Any]:
        """Generate embeddings using Claude."""
        # Anthropic doesn't directly support embeddings at the moment,
        # so we'll implement custom embedding extraction
        texts = [text] if isinstance(text, str) else text
        
        try:
            # This is a placeholder implementation
            # In a real scenario, you might use a different service for embeddings
            embeddings = []
            for t in texts:
                response = await self.generate_text(
                    prompt=f"Please analyze this text and provide a JSON array representing its embedding:\n\n{t}",
                    model=model,
                    **kwargs
                )
                # This is simplified; in a real implementation, you'd use a proper embedding API
                embedding = [0.5] * 768  # Mock embedding
                embeddings.append(embedding)
            
            return {
                "embeddings": embeddings,
                "model": model,
                "metadata": {"custom_implementation": True}
            }
        except Exception as e:
            self.logger.error(f"Error generating embeddings with Claude: {str(e)}")
            raise
    
    async def process_document(
        self,
        document: bytes,
        model: str = "claude-3-sonnet-20240229",
        prompt: Optional[str] = None,
        **kwargs
    ) -> Dict[str, Any]:
        """Process a document using Claude."""
        try:
            if not prompt:
                prompt = "Please analyze this document and extract the key information."
            
            # Encode document as base64
            base64_document = base64.b64encode(document).decode("utf-8")
            mime_type = kwargs.get("mime_type", "application/pdf")
            
            message = self.client.messages.create(
                model=model,
                max_tokens=kwargs.get("max_tokens", 1024),
                temperature=kwargs.get("temperature", 0.7),
                messages=[
                    {
                        "role": "user", 
                        "content": [
                            {"type": "text", "text": prompt},
                            {"type": "image", "source": {"type": "base64", "media_type": mime_type, "data": base64_document}}
                        ]
                    }
                ]
            )
            
            return {
                "text": message.content[0].text,
                "model": model,
                "usage": {
                    "prompt_tokens": message.usage.input_tokens,
                    "completion_tokens": message.usage.output_tokens,
                    "total_tokens": message.usage.input_tokens + message.usage.output_tokens
                },
                "metadata": {
                    "message_id": message.id,
                    "model_version": model,
                    "document_type": mime_type
                }
            }
        except Exception as e:
            self.logger.error(f"Error processing document with Claude: {str(e)}")
            raise
```

#### OpenAI Service

```python
import openai
from typing import Any, Dict, List, Optional, Union
import base64

from .base import AIService

class OpenAIService(AIService):
    """OpenAI service implementation."""
    
    def __init__(self, config: Dict[str, Any]):
        super().__init__(config)
        self.client = openai.OpenAI(api_key=config["api_key"])
        
    def list_models(self) -> List[Dict[str, Any]]:
        """List available OpenAI models."""
        return [
            {
                "id": "gpt-4o",
                "name": "GPT-4o",
                "capabilities": ["text", "vision", "document"],
                "context_window": 128000,
                "max_tokens": 4096
            },
            {
                "id": "gpt-4-turbo",
                "name": "GPT-4 Turbo",
                "capabilities": ["text", "vision"],
                "context_window": 128000,
                "max_tokens": 4096
            },
            {
                "id": "gpt-3.5-turbo",
                "name": "GPT-3.5 Turbo",
                "capabilities": ["text"],
                "context_window": 16385,
                "max_tokens": 4096
            },
            {
                "id": "text-embedding-3-large",
                "name": "Text Embedding Large",
                "capabilities": ["embedding"],
                "dimensions": 3072
            }
        ]
    
    async def generate_text(
        self,
        prompt: str,
        model: str = "gpt-4o",
        max_tokens: Optional[int] = 1024,
        temperature: float = 0.7,
        stop_sequences: Optional[List[str]] = None,
        **kwargs
    ) -> Dict[str, Any]:
        """Generate text using OpenAI."""
        try:
            completion = await self.client.chat.completions.create(
                model=model,
                messages=[{"role": "user", "content": prompt}],
                max_tokens=max_tokens,
                temperature=temperature,
                stop=stop_sequences,
                **kwargs
            )
            
            return {
                "text": completion.choices[0].message.content,
                "model": model,
                "usage": {
                    "prompt_tokens": completion.usage.prompt_tokens,
                    "completion_tokens": completion.usage.completion_tokens,
                    "total_tokens": completion.usage.total_tokens
                },
                "metadata": {
                    "id": completion.id,
                    "model_version": completion.model
                }
            }
        except Exception as e:
            self.logger.error(f"Error generating text with OpenAI: {str(e)}")
            raise
    
    async def embed_text(
        self,
        text: Union[str, List[str]],
        model: str = "text-embedding-3-large",
        **kwargs
    ) -> Dict[str, Any]:
        """Generate embeddings using OpenAI."""
        try:
            texts = [text] if isinstance(text, str) else text
            
            response = await self.client.embeddings.create(
                model=model,
                input=texts,
                **kwargs
            )
            
            return {
                "embeddings": [data.embedding for data in response.data],
                "model": model,
                "usage": {
                    "prompt_tokens": response.usage.prompt_tokens,
                    "total_tokens": response.usage.total_tokens
                },
                "metadata": {
                    "model_version": response.model
                }
            }
        except Exception as e:
            self.logger.error(f"Error generating embeddings with OpenAI: {str(e)}")
            raise
    
    async def process_document(
        self,
        document: bytes,
        model: str = "gpt-4o",
        prompt: Optional[str] = None,
        **kwargs
    ) -> Dict[str, Any]:
        """Process a document using OpenAI."""
        try:
            if not prompt:
                prompt = "Please analyze this document and extract the key information."
            
            # Encode document as base64
            base64_document = base64.b64encode(document).decode("utf-8")
            mime_type = kwargs.get("mime_type", "application/pdf")
            
            completion = await self.client.chat.completions.create(
                model=model,
                messages=[
                    {
                        "role": "user", 
                        "content": [
                            {"type": "text", "text": prompt},
                            {"type": "image_url", "image_url": {"url": f"data:{mime_type};base64,{base64_document}"}}
                        ]
                    }
                ],
                max_tokens=kwargs.get("max_tokens", 1024),
                temperature=kwargs.get("temperature", 0.7),
                **kwargs
            )
            
            return {
                "text": completion.choices[0].message.content,
                "model": model,
                "usage": {
                    "prompt_tokens": completion.usage.prompt_tokens,
                    "completion_tokens": completion.usage.completion_tokens,
                    "total_tokens": completion.usage.total_tokens
                },
                "metadata": {
                    "id": completion.id,
                    "model_version": completion.model,
                    "document_type": mime_type
                }
            }
        except Exception as e:
            self.logger.error(f"Error processing document with OpenAI: {str(e)}")
            raise
```

### Model Selection Strategy

The system implements intelligent model selection based on task requirements, with automatic fallback mechanisms:

```python
from typing import Dict, List, Optional
import logging

from .registry import AIServiceRegistry

logger = logging.getLogger("ai_service.model_selection")

class ModelSelectionStrategy:
    """Strategy for selecting the optimal AI model for a given task."""
    
    def __init__(self, registry: AIServiceRegistry, config: Dict):
        """
        Initialize the model selection strategy.
        
        Args:
            registry: The AI service registry
            config: Configuration for model selection
        """
        self.registry = registry
        self.config = config
        self.default_models = config.get("default_models", {})
        
    def select_model(
        self, 
        task_type: str,
        task_params: Dict,
        client_id: Optional[str] = None,
        document_type: Optional[str] = None,
        priority: str = "balanced"
    ) -> Dict:
        """
        Select the optimal model for a task.
        
        Args:
            task_type: Type of task (e.g., "text_generation", "embedding", "document_processing")
            task_params: Parameters specific to the task
            client_id: Optional client identifier for client-specific models
            document_type: Optional document type for document processing tasks
            priority: Priority strategy ("speed", "accuracy", "cost", "balanced")
            
        Returns:
            Dictionary with selected service name, model ID, and fallback options
        """
        # Check for client-specific model preferences
        if client_id and client_id in self.config.get("client_models", {}):
            client_config = self.config["client_models"][client_id]
            if task_type in client_config:
                logger.info(f"Using client-specific model configuration for client {client_id}")
                return client_config[task_type]
        
        # Check for document-type specific models
        if document_type and task_type == "document_processing":
            doc_configs = self.config.get("document_type_models", {})
            if document_type in doc_configs:
                logger.info(f"Using document-type specific model for {document_type}")
                return doc_configs[document_type]
        
        # Use priority-based selection
        available_models = self._get_models_for_task(task_type)
        
        if not available_models:
            raise ValueError(f"No models available for task type {task_type}")
        
        # Filter models based on task requirements
        required_context = task_params.get("required_context_window")
        if required_context:
            available_models = [m for m in available_models 
                               if m.get("context_window", 0) >= required_context]
        
        if not available_models:
            logger.warning(f"No models meet the context window requirement of {required_context}")
            # Fall back to models for the task
            available_models = self._get_models_for_task(task_type)
        
        # Sort based on priority
        if priority == "speed":
            # Sort by speed (using a speed score if available, otherwise a model-specific ranking)
            available_models.sort(key=lambda m: m.get("speed_score", self._get_default_speed_ranking(m["id"])))
        elif priority == "accuracy":
            # Sort by accuracy (higher is better)
            available_models.sort(key=lambda m: m.get("accuracy_score", 0), reverse=True)
        elif priority == "cost":
            # Sort by cost (lower is better)
            available_models.sort(key=lambda m: m.get("cost_per_1k_tokens", float("inf")))
        else:  # balanced
            # Use a balanced score considering speed, accuracy and cost
            available_models.sort(key=self._calculate_balanced_score, reverse=True)
        
        # Select primary model and fallbacks
        primary = available_models[0]
        fallbacks = available_models[1:3] if len(available_models) > 1 else []
        
        return {
            "service": primary["service"],
            "model": primary["id"],
            "fallbacks": [{"service": m["service"], "model": m["id"]} for m in fallbacks]
        }
    
    def _get_models_for_task(self, task_type: str) -> List[Dict]:
        """Get all available models suitable for a specific task type."""
        all_models = self.registry.list_models()
        
        # Map task types to required capabilities
        capability_map = {
            "text_generation": ["text"],
            "embedding": ["embedding"],
            "document_processing": ["document", "vision"],
            "vision": ["vision"]
        }
        
        required_capabilities = capability_map.get(task_type, [])
        if not required_capabilities:
            logger.warning(f"Unknown task type: {task_type}")
            return []
        
        # Filter models with the required capabilities
        suitable_models = []
        for model in all_models:
            capabilities = model.get("capabilities", [])
            if all(cap in capabilities for cap in required_capabilities):
                suitable_models.append(model)
        
        return suitable_models
    
    def _get_default_speed_ranking(self, model_id: str) -> int:
        """Get a default speed ranking for common models."""
        rankings = {
            "claude-3-haiku-20240307": 1,
            "gpt-3.5-turbo": 2,
            "gpt-4o": 3,
            "claude-3-sonnet-20240229": 4,
            "gpt-4-turbo": 5,
            "claude-3-opus-20240229": 6
        }
        return rankings.get(model_id, 10)  # Default to 10 (slow) if unknown
    
    def _calculate_balanced_score(self, model: Dict) -> float:
        """Calculate a balanced score considering speed, accuracy, and cost."""
        # Higher score is better
        speed = 1.0 / (model.get("speed_score", self._get_default_speed_ranking(model["id"])))
        accuracy = model.get("accuracy_score", 0.5)  # Default to middle
        cost = 1.0 / (model.get("cost_per_1k_tokens", 0.01) + 0.001)  # Avoid division by zero
        
        # Weighted sum with configurable weights
        weights = self.config.get("balanced_weights", {"speed": 0.3, "accuracy": 0.5, "cost": 0.2})
        score = (
            weights["speed"] * speed +
            weights["accuracy"] * accuracy +
            weights["cost"] * cost
        )
        
        return score
```

### Prompt Templates

Structured prompt templates with version control for reproducible results:

```python
from typing import Dict, Any, Optional, List
import json
import os
import uuid
from datetime import datetime
import logging

logger = logging.getLogger("ai_service.prompt_templates")

class PromptTemplate:
    """A versioned template for generating prompts."""
    
    def __init__(
        self,
        template_id: str,
        version: str,
        template: str,
        metadata: Optional[Dict[str, Any]] = None
    ):
        """
        Initialize a prompt template.
        
        Args:
            template_id: Unique identifier for the template
            version: Semantic version of the template (e.g., "1.0.0")
            template: The prompt template string with placeholders
            metadata: Optional metadata about the template
        """
        self.template_id = template_id
        self.version = version
        self.template = template
        self.metadata = metadata or {}
        
    def render(self, **kwargs) -> str:
        """
        Render the template with provided parameters.
        
        Args:
            **kwargs: Parameters to fill in the template
            
        Returns:
            The rendered prompt string
        """
        try:
            # Simple placeholder replacement
            prompt = self.template
            for key, value in kwargs.items():
                placeholder = f"{{{{{key}}}}}"
                prompt = prompt.replace(placeholder, str(value))
            
            # Check for any unfilled placeholders
            import re
            unfilled = re.findall(r"{{([^}]+)}}", prompt)
            if unfilled:
                logger.warning(f"Unfilled placeholders in prompt: {unfilled}")
            
            return prompt
        except Exception as e:
            logger.error(f"Error rendering prompt template: {str(e)}")
            raise

class PromptTemplateManager:
    """Manager for prompt templates."""
    
    def __init__(self, templates_dir: str):
        """
        Initialize the prompt template manager.
        
        Args:
            templates_dir: Directory containing template files
        """
        self.templates_dir = templates_dir
        self.templates: Dict[str, Dict[str, PromptTemplate]] = {}
        self._load_templates()
        
    def _load_templates(self):
        """Load templates from the templates directory."""
        try:
            if not os.path.exists(self.templates_dir):
                logger.warning(f"Templates directory not found: {self.templates_dir}")
                return
            
            for filename in os.listdir(self.templates_dir):
                if not filename.endswith(".json"):
                    continue
                
                try:
                    with open(os.path.join(self.templates_dir, filename), "r") as f:
                        template_data = json.load(f)
                    
                    template_id = template_data.get("id")
                    version = template_data.get("version", "1.0.0")
                    template_str = template_data.get("template")
                    metadata = template_data.get("metadata", {})
                    
                    if not template_id or not template_str:
                        logger.warning(f"Invalid template file: {filename}")
                        continue
                    
                    if template_id not in self.templates:
                        self.templates[template_id] = {}
                    
                    self.templates[template_id][version] = PromptTemplate(
                        template_id=template_id,
                        version=version,
                        template=template_str,
                        metadata=metadata
                    )
                    
                    logger.info(f"Loaded template {template_id} v{version}")
                except Exception as e:
                    logger.error(f"Error loading template file {filename}: {str(e)}")
        except Exception as e:
            logger.error(f"Error loading templates: {str(e)}")
    
    def get_template(
        self, 
        template_id: str, 
        version: Optional[str] = None
    ) -> PromptTemplate:
        """
        Get a specific template by ID and optional version.
        
        Args:
            template_id: Template identifier
            version: Optional specific version, otherwise latest
            
        Returns:
            The prompt template
            
        Raises:
            ValueError: If template or version not found
        """
        if template_id not in self.templates:
            raise ValueError(f"Template not found: {template_id}")
        
        if version:
            if version not in self.templates[template_id]:
                raise ValueError(f"Version {version} not found for template {template_id}")
            return self.templates[template_id][version]
        
        # Get latest version
        versions = list(self.templates[template_id].keys())
        versions.sort(key=lambda v: [int(x) for x in v.split(".")])
        latest = versions[-1]
        return self.templates[template_id][latest]
    
    def create_template(
        self,
        template_str: str,
        metadata: Optional[Dict[str, Any]] = None,
        template_id: Optional[str] = None,
        version: str = "1.0.0"
    ) -> PromptTemplate:
        """
        Create and save a new prompt template.
        
        Args:
            template_str: The prompt template string
            metadata: Optional metadata
            template_id: Optional ID, otherwise generated
            version: Template version, defaults to "1.0.0"
            
        Returns:
            The created prompt template
        """
        template_id = template_id or f"template_{uuid.uuid4().hex[:8]}"
        metadata = metadata or {}
        metadata["created_at"] = datetime.utcnow().isoformat()
        
        template = PromptTemplate(
            template_id=template_id,
            version=version,
            template=template_str,
            metadata=metadata
        )
        
        # Save to in-memory registry
        if template_id not in self.templates:
            self.templates[template_id] = {}
        self.templates[template_id][version] = template
        
        # Persist to disk
        try:
            os.makedirs(self.templates_dir, exist_ok=True)
            template_file = os.path.join(self.templates_dir, f"{template_id}_{version}.json")
            
            with open(template_file, "w") as f:
                json.dump({
                    "id": template_id,
                    "version": version,
                    "template": template_str,
                    "metadata": metadata
                }, f, indent=2)
            
            logger.info(f"Saved template {template_id} v{version}")
        except Exception as e:
            logger.error(f"Error saving template {template_id}: {str(e)}")
        
        return template
    
    def list_templates(self) -> List[Dict[str, Any]]:
        """
        List all available templates.
        
        Returns:
            List of template summaries
        """
        result = []
        for template_id, versions in self.templates.items():
            for version, template in versions.items():
                result.append({
                    "id": template_id,
                    "version": version,
                    "metadata": template.metadata,
                    "preview": template.template[:100] + ("..." if len(template.template) > 100 else "")
                })
        return result
```

### Usage Examples

#### Document Processing

```python
async def process_document_with_ai(
    document_path: str,
    template_id: str,
    document_type: str,
    client_id: Optional[str] = None,
    priority: str = "balanced"
) -> Dict[str, Any]:
    """
    Process a document using the appropriate AI service.
    
    Args:
        document_path: Path to the document file
        template_id: Prompt template ID to use
        document_type: Type of document (e.g., "lab_results", "certificate_of_analysis")
        client_id: Optional client ID for client-specific processing
        priority: Priority strategy for model selection
        
    Returns:
        Processing results
    """
    # Setup
    registry = get_ai_service_registry()
    template_manager = get_prompt_template_manager()
    model_selection = ModelSelectionStrategy(registry, get_model_selection_config())
    
    # Get document content
    with open(document_path, "rb") as f:
        document_content = f.read()
    
    # Determine MIME type
    import mimetypes
    mime_type = mimetypes.guess_type(document_path)[0] or "application/pdf"
    
    # Get prompt template
    template = template_manager.get_template(template_id)
    
    # Render prompt with document-specific context
    prompt = template.render(
        document_type=document_type,
        client_id=client_id,
        mime_type=mime_type,
        context="Extract all key information from this document in a structured format."
    )
    
    # Select model
    task_params = {
        "required_context_window": len(document_content) // 100,  # Rough estimate
        "complexity": "high" if document_type in ["lab_results", "certificate_of_analysis"] else "medium"
    }
    model_selection_result = model_selection.select_model(
        task_type="document_processing",
        task_params=task_params,
        client_id=client_id,
        document_type=document_type,
        priority=priority
    )
    
    # Get selected service
    service = registry.get_service(model_selection_result["service"])
    model = model_selection_result["model"]
    
    # Process document
    try:
        result = await service.process_document(
            document=document_content,
            model=model,
            prompt=prompt,
            mime_type=mime_type
        )
        
        # Add metadata
        result["template_id"] = template_id
        result["template_version"] = template.version
        result["document_type"] = document_type
        result["client_id"] = client_id
        
        return result
    except Exception as e:
        logger.error(f"Error processing document: {str(e)}")
        
        # Try fallback if available
        for fallback in model_selection_result.get("fallbacks", []):
            try:
                logger.info(f"Trying fallback service {fallback['service']} with model {fallback['model']}")
                fallback_service = registry.get_service(fallback["service"])
                fallback_result = await fallback_service.process_document(
                    document=document_content,
                    model=fallback["model"],
                    prompt=prompt,
                    mime_type=mime_type
                )
                
                # Add metadata
                fallback_result["template_id"] = template_id
                fallback_result["template_version"] = template.version
                fallback_result["document_type"] = document_type
                fallback_result["client_id"] = client_id
                fallback_result["used_fallback"] = True
                
                return fallback_result
            except Exception as fallback_error:
                logger.error(f"Fallback also failed: {str(fallback_error)}")
        
        # All attempts failed
        raise
```

#### Text Generation with Structured Output

```python
async def generate_structured_output(
    input_data: Dict[str, Any],
    output_schema: Dict[str, Any],
    template_id: str,
    client_id: Optional[str] = None
) -> Dict[str, Any]:
    """
    Generate structured output using AI.
    
    Args:
        input_data: Input data for generation
        output_schema: JSON schema for the expected output
        template_id: Prompt template ID
        client_id: Optional client ID
        
    Returns:
        Structured generation results
    """
    # Setup
    registry = get_ai_service_registry()
    template_manager = get_prompt_template_manager()
    model_selection = ModelSelectionStrategy(registry, get_model_selection_config())
    
    # Get prompt template
    template = template_manager.get_template(template_id)
    
    # Render prompt
    schema_str = json.dumps(output_schema, indent=2)
    input_str = json.dumps(input_data, indent=2)
    
    prompt = template.render(
        input=input_str,
        schema=schema_str,
        instructions="Generate a valid JSON object according to the schema provided."
    )
    
    # Select model
    task_params = {
        "required_context_window": len(prompt) + 1000,  # prompt length plus buffer
        "complexity": "medium"
    }
    model_selection_result = model_selection.select_model(
        task_type="text_generation",
        task_params=task_params,
        client_id=client_id
    )
    
    # Get service
    service = registry.get_service(model_selection_result["service"])
    model = model_selection_result["model"]
    
    # Generate text
    try:
        result = await service.generate_text(
            prompt=prompt,
            model=model,
            temperature=0.2,  # Low temperature for more deterministic output
            max_tokens=2048
        )
        
        # Extract and parse JSON from response
        import re
        json_match = re.search(r"```json\n([\s\S]*?)\n```", result["text"])
        json_str = json_match.group(1) if json_match else result["text"]
        
        try:
            structured_data = json.loads(json_str)
            
            # Add the structured data to result
            result["structured_data"] = structured_data
            result["is_valid"] = True
        except json.JSONDecodeError as json_error:
            logger.warning(f"Failed to parse JSON from response: {str(json_error)}")
            result["is_valid"] = False
        
        # Add metadata
        result["template_id"] = template_id
        result["template_version"] = template.version
        result["client_id"] = client_id
        
        return result
    except Exception as e:
        logger.error(f"Error generating structured output: {str(e)}")
        raise
```

## Performance Considerations

1. **Caching Strategies**:
   - Implement response caching for frequently used prompts
   - Use distributed caching for horizontal scaling
   - Cache model selections for similar requests

2. **Concurrency Management**:
   - Rate limiting per provider to avoid API throttling
   - Concurrent request management with backoff strategies
   - Connection pooling for improved throughput

3. **Resource Optimization**:
   - Batch similar requests when possible
   - Implement token usage tracking and budget controls
   - Dynamic model selection based on workload and cost

4. **Monitoring and Telemetry**:
   - Track latency, success rates, and token usage by model
   - Log all requests with unique IDs for traceability
   - Implement circuit breakers for failing services

## Security Considerations

1. **API Key Management**:
   - Use AWS Secrets Manager or similar for secure key storage
   - Rotate API keys on a regular schedule
   - Implement least-privilege access to AI services

2. **Data Protection**:
   - Never log sensitive document content
   - Implement data retention policies
   - Sanitize inputs to prevent prompt injection attacks

3. **Compliance Controls**:
   - Ensure all AI usage complies with terms of service
   - Implement auditing for all AI requests
   - Track data flow for compliance reporting

## Future Enhancements

1. **Dynamic Model Selection Learning**:
   - Implement reinforcement learning for optimal model selection
   - Track and learn from model performance on specific tasks

2. **Enhanced Prompt Management**:
   - Collaborative prompt development interface
   - Version control and approval workflow for prompts
   - A/B testing framework for prompt optimization

3. **Custom Fine-tuned Models**:
   - Integration with custom fine-tuned models
   - Training pipeline for specialized document models
   - Model evaluation and continuous improvement framework

4. **Advanced Error Handling**:
   - Smarter error recovery with context-aware retry mechanisms
   - Enhanced fallback chains with quality checks
   - Self-healing prompts that adapt to failures

## References

1. [Anthropic Claude API Documentation](https://docs.anthropic.com/claude/reference/getting-started-with-the-api)
2. [OpenAI API Documentation](https://platform.openai.com/docs/api-reference)
3. [AWS Lambda Best Practices for Python](https://docs.aws.amazon.com/lambda/latest/dg/lambda-python.html)
4. [Python Type Hints Documentation](https://docs.python.org/3/library/typing.html)
5. [Async IO in Python](https://docs.python.org/3/library/asyncio.html)