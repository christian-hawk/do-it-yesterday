# Global Features

**Version:** 1.0.0

## Overview

This document describes the system-wide features and cross-cutting concerns in the AI Processors system. These features provide consistent functionality across all components and ensure the system operates reliably, securely, and efficiently.

## Key Principles

1. **Consistency**: Global features should be implemented consistently across all components
2. **Configuration Over Code**: Features should be configurable without code changes
3. **Observability**: System state and behavior should be transparent and monitorable
4. **Resilience**: The system should gracefully handle failures and recover automatically
5. **Security**: Security controls should be applied consistently system-wide

## Features

### Logging Framework

The AI Processors system implements a structured logging system that provides consistent, searchable logs across all components.

#### Implementation

```python
import logging
import json
from typing import Any, Dict, Optional
from contextvars import ContextVar

# Context variables for request tracking
request_id: ContextVar[str] = ContextVar('request_id', default='')
session_id: ContextVar[str] = ContextVar('session_id', default='')

class StructuredLogger:
    """Provides structured logging with consistent format and context."""
    
    def __init__(self, name: str):
        self.logger = logging.getLogger(name)
        
    def _get_context(self) -> Dict[str, Any]:
        """Gather context data for structured logging."""
        return {
            'request_id': request_id.get(),
            'session_id': session_id.get(),
        }
    
    def info(self, message: str, **kwargs) -> None:
        """Log informational message with context."""
        context = self._get_context()
        context.update(kwargs)
        self.logger.info(message, extra={'structured': json.dumps(context)})
        
    def error(self, message: str, exc_info: Optional[Exception] = None, **kwargs) -> None:
        """Log error message with context and optional exception info."""
        context = self._get_context()
        context.update(kwargs)
        self.logger.error(message, exc_info=exc_info, extra={'structured': json.dumps(context)})
        
    # Additional logging methods as needed...
```

#### Usage

```python
from common.logging import StructuredLogger

logger = StructuredLogger(__name__)

def process_document(document_id: str, content: bytes) -> Dict[str, Any]:
    """Process a document using AI models."""
    logger.info("Starting document processing", document_id=document_id, size=len(content))
    
    try:
        # Processing logic...
        result = ai_service.extract_data(content)
        logger.info("Document processing complete", document_id=document_id)
        return result
    except Exception as e:
        logger.error("Document processing failed", 
                     exc_info=e, 
                     document_id=document_id, 
                     error_type=type(e).__name__)
        raise
```

### Feature Flags

The feature flag system allows dynamic enabling/disabling of features without code deployments.

#### Implementation

```python
from typing import Dict, Any, Optional
import boto3
from pydantic import BaseModel
from functools import lru_cache

class FeatureFlag(BaseModel):
    """Model representing a feature flag configuration."""
    name: str
    enabled: bool
    description: str
    client_overrides: Dict[str, bool] = {}
    percentage_rollout: Optional[int] = None

class FeatureFlagService:
    """Service for managing and evaluating feature flags."""
    
    def __init__(self):
        self.ssm_client = boto3.client('ssm')
        self._flags_cache = {}
        self._cache_timestamp = 0
        
    @lru_cache(maxsize=128)
    def is_enabled(self, flag_name: str, context: Dict[str, Any] = None) -> bool:
        """
        Check if a feature flag is enabled in the given context.
        
        Args:
            flag_name: The name of the feature flag
            context: Optional context containing client_id, user_id, etc.
            
        Returns:
            True if the feature is enabled, False otherwise
        """
        flag = self._get_flag(flag_name)
        if not flag:
            return False
            
        # If client-specific override exists and client_id is in context
        if context and 'client_id' in context and context['client_id'] in flag.client_overrides:
            return flag.client_overrides[context['client_id']]
            
        # Percentage-based rollout
        if flag.percentage_rollout is not None and context and 'user_id' in context:
            user_hash = hash(context['user_id']) % 100
            return user_hash < flag.percentage_rollout
            
        return flag.enabled
        
    def _get_flag(self, flag_name: str) -> Optional[FeatureFlag]:
        """Retrieve a feature flag, with caching."""
        self._refresh_flags_if_needed()
        return self._flags_cache.get(flag_name)
        
    def _refresh_flags_if_needed(self) -> None:
        """Refresh the flags cache if needed."""
        # Implementation details for loading flags from Parameter Store
        # and caching them for efficient access
```

#### Usage

```python
from common.features import feature_flag_service

def process_document(document_id: str, content: bytes, client_id: str) -> Dict[str, Any]:
    """Process a document using AI models."""
    context = {
        'client_id': client_id,
        'document_id': document_id
    }
    
    # Check if enhanced processing is enabled
    if feature_flag_service.is_enabled('enhanced_processing_v2', context):
        # Use the new enhanced processing pipeline
        return enhanced_processing_pipeline(content)
    else:
        # Use the standard processing pipeline
        return standard_processing_pipeline(content)
```

### Health Monitoring

The health monitoring system provides insights into the system's operational status.

#### Implementation

```python
from typing import Dict, List, Any
from enum import Enum
import time
import asyncio

class HealthStatus(str, Enum):
    """Possible health status values."""
    HEALTHY = "healthy"
    DEGRADED = "degraded"
    UNHEALTHY = "unhealthy"

class HealthCheck:
    """Base class for health checks."""
    
    def __init__(self, name: str, description: str):
        self.name = name
        self.description = description
        
    async def check(self) -> Dict[str, Any]:
        """
        Perform a health check and return the results.
        
        Returns:
            Dict containing status and details of the health check
        """
        raise NotImplementedError("Subclasses must implement check()")

class DynamoDBHealthCheck(HealthCheck):
    """Health check for DynamoDB."""
    
    def __init__(self, table_name: str):
        super().__init__(
            name=f"dynamodb-{table_name}",
            description=f"Checks connectivity to DynamoDB table {table_name}"
        )
        self.table_name = table_name
        
    async def check(self) -> Dict[str, Any]:
        start_time = time.time()
        try:
            # Implementation for checking DynamoDB table health
            # For example, a simple DescribeTable operation
            return {
                "status": HealthStatus.HEALTHY,
                "responseTime": time.time() - start_time,
                "details": {
                    "table": self.table_name,
                }
            }
        except Exception as e:
            return {
                "status": HealthStatus.UNHEALTHY,
                "responseTime": time.time() - start_time,
                "details": {
                    "table": self.table_name,
                    "error": str(e)
                }
            }

class HealthService:
    """Service for managing and executing health checks."""
    
    def __init__(self):
        self.checks: List[HealthCheck] = []
        
    def register_check(self, check: HealthCheck) -> None:
        """Register a health check."""
        self.checks.append(check)
        
    async def run_checks(self) -> Dict[str, Any]:
        """Run all registered health checks."""
        results = {}
        overall_status = HealthStatus.HEALTHY
        
        check_tasks = [check.check() for check in self.checks]
        check_results = await asyncio.gather(*check_tasks, return_exceptions=True)
        
        for check, result in zip(self.checks, check_results):
            if isinstance(result, Exception):
                results[check.name] = {
                    "status": HealthStatus.UNHEALTHY,
                    "error": str(result)
                }
                overall_status = HealthStatus.UNHEALTHY
            else:
                results[check.name] = result
                if result["status"] == HealthStatus.UNHEALTHY:
                    overall_status = HealthStatus.UNHEALTHY
                elif result["status"] == HealthStatus.DEGRADED and overall_status == HealthStatus.HEALTHY:
                    overall_status = HealthStatus.DEGRADED
                    
        return {
            "status": overall_status,
            "timestamp": time.time(),
            "checks": results
        }
```

#### Usage

```python
import asyncio
from common.health import HealthService, DynamoDBHealthCheck, S3HealthCheck

# Set up health checks
health_service = HealthService()
health_service.register_check(DynamoDBHealthCheck("documents-table"))
health_service.register_check(DynamoDBHealthCheck("processing-history-table"))
health_service.register_check(S3HealthCheck("document-storage-bucket"))

# Health check endpoint for FastAPI
@app.get("/health")
async def health():
    """Health check endpoint."""
    results = await health_service.run_checks()
    if results["status"] != "healthy":
        return JSONResponse(content=results, status_code=503)
    return results
```

### Internationalization (i18n)

The internationalization framework supports multiple languages and regional formats.

#### Implementation

```python
from typing import Dict, Any, Optional
import gettext
import os
from functools import lru_cache

class I18nService:
    """Service for internationalization support."""
    
    def __init__(self, domain: str, locale_dir: str):
        self.domain = domain
        self.locale_dir = locale_dir
        self._translations = {}
        
    @lru_cache(maxsize=32)
    def get_translation(self, locale: str) -> gettext.GNUTranslations:
        """Get translation for the specified locale."""
        if locale not in self._translations:
            try:
                translation = gettext.translation(
                    self.domain, 
                    localedir=self.locale_dir, 
                    languages=[locale]
                )
                self._translations[locale] = translation
            except FileNotFoundError:
                # Fallback to default language if translation not found
                translation = gettext.NullTranslations()
                self._translations[locale] = translation
                
        return self._translations[locale]
        
    def gettext(self, message: str, locale: str = 'en') -> str:
        """Translate a message to the specified locale."""
        translation = self.get_translation(locale)
        return translation.gettext(message)
    
    def format_date(self, date_obj, locale: str = 'en', format: str = 'short') -> str:
        """Format a date according to the locale's conventions."""
        # Implementation for locale-aware date formatting
        
    def format_number(self, number, locale: str = 'en') -> str:
        """Format a number according to the locale's conventions."""
        # Implementation for locale-aware number formatting
```

#### Usage

```python
from common.i18n import i18n_service

def generate_report(client_id: str, data: Dict[str, Any], locale: str = 'en') -> str:
    """Generate a report in the client's preferred language."""
    
    title = i18n_service.gettext("Processing Results Report", locale)
    date_str = i18n_service.format_date(data["processing_date"], locale)
    
    report = f"{title}\n\n"
    report += f"{i18n_service.gettext('Processing Date', locale)}: {date_str}\n"
    report += f"{i18n_service.gettext('Document Count', locale)}: {i18n_service.format_number(len(data['documents']), locale)}\n"
    
    # Additional report formatting...
    
    return report
```

### System-wide Configuration

The configuration system allows for centralized, environment-specific configuration.

#### Implementation

```python
from typing import Any, Dict, Optional, Type, TypeVar
from pydantic import BaseModel, Field
import boto3
import os
import json
from functools import lru_cache

T = TypeVar('T', bound=BaseModel)

class ConfigService:
    """Service for managing application configuration."""
    
    def __init__(self, environment: str = None):
        self.environment = environment or os.environ.get('ENVIRONMENT', 'development')
        self.ssm_client = boto3.client('ssm')
        self._config_cache = {}
        
    @lru_cache(maxsize=32)
    def get_parameter(self, name: str, default: Any = None) -> Any:
        """Get a configuration parameter."""
        param_name = f"/{self.environment}/ai-processors/{name}"
        try:
            response = self.ssm_client.get_parameter(
                Name=param_name,
                WithDecryption=True
            )
            value = response['Parameter']['Value']
            
            # Try to parse JSON if possible
            try:
                return json.loads(value)
            except json.JSONDecodeError:
                return value
        except self.ssm_client.exceptions.ParameterNotFound:
            return default
            
    def get_config(self, config_class: Type[T]) -> T:
        """Get a strongly-typed configuration object."""
        class_name = config_class.__name__
        
        if class_name not in self._config_cache:
            # Get configuration data from Parameter Store
            config_data = self.get_parameter(f"config/{class_name.lower()}")
            if not config_data:
                config_data = {}
                
            # Create and validate the configuration object
            config_instance = config_class(**config_data)
            self._config_cache[class_name] = config_instance
            
        return self._config_cache[class_name]
```

#### Usage

```python
from pydantic import BaseModel, Field
from common.config import config_service

class AIModelConfig(BaseModel):
    """Configuration for AI models."""
    default_model: str = Field("claude-3-sonnet-20240229", description="Default AI model to use")
    timeout_seconds: int = Field(30, description="Timeout for AI model requests")
    max_retries: int = Field(3, description="Maximum number of retries for failed AI requests")
    fallback_model: str = Field("gpt-3.5-turbo", description="Fallback model if primary fails")

def process_document(content: bytes) -> Dict[str, Any]:
    """Process a document using AI models."""
    # Get AI model configuration
    config = config_service.get_config(AIModelConfig)
    
    # Use configuration values
    ai_service = AIService(
        model=config.default_model,
        timeout=config.timeout_seconds,
        max_retries=config.max_retries,
        fallback_model=config.fallback_model
    )
    
    return ai_service.extract_data(content)
```

## Integration Points

### Lambda Function Integration

```python
import json
from common.logging import StructuredLogger, request_id
from common.features import feature_flag_service
from common.config import config_service

logger = StructuredLogger(__name__)

def handler(event, context):
    """Lambda function handler with global features integration."""
    # Set request ID for logging context
    req_id = event.get('requestContext', {}).get('requestId', context.aws_request_id)
    request_id.set(req_id)
    
    logger.info("Lambda function invoked", lambda_name=context.function_name)
    
    try:
        # Parse request data
        body = json.loads(event.get('body', '{}'))
        
        # Feature flag check
        client_id = body.get('client_id')
        context = {'client_id': client_id}
        
        if feature_flag_service.is_enabled('new_document_processor', context):
            # Use new processing logic
            result = new_document_processor(body)
        else:
            # Use standard processing logic
            result = standard_document_processor(body)
            
        logger.info("Lambda function completed successfully")
        
        return {
            'statusCode': 200,
            'body': json.dumps(result)
        }
        
    except Exception as e:
        logger.error("Lambda function failed", exc_info=e)
        
        return {
            'statusCode': 500,
            'body': json.dumps({
                'error': 'Internal server error',
                'request_id': req_id
            })
        }
```

### Integration with AI Services

```python
from common.logging import StructuredLogger
from common.config import config_service
from common.features import feature_flag_service

logger = StructuredLogger(__name__)

class AIServiceRegistry:
    """Registry of available AI service providers."""
    
    def __init__(self):
        self.providers = {}
        self.default_provider = None
        
    def register_provider(self, name: str, provider, is_default: bool = False):
        """Register an AI service provider."""
        self.providers[name] = provider
        if is_default:
            self.default_provider = name
            
    def get_provider(self, name: str = None):
        """Get an AI service provider by name."""
        if name and name in self.providers:
            return self.providers[name]
        return self.providers[self.default_provider]

# Usage example
def initialize_ai_services():
    """Initialize AI service providers with global features."""
    registry = AIServiceRegistry()
    
    # Get configuration for AI providers
    anthropic_config = config_service.get_parameter('ai/anthropic')
    openai_config = config_service.get_parameter('ai/openai')
    
    # Configure logging for AI services
    anthropic_service = AnthropicService(
        api_key=anthropic_config['api_key'],
        logger=StructuredLogger('ai.anthropic')
    )
    
    openai_service = OpenAIService(
        api_key=openai_config['api_key'],
        logger=StructuredLogger('ai.openai')
    )
    
    # Register providers
    registry.register_provider('anthropic', anthropic_service, is_default=True)
    registry.register_provider('openai', openai_service)
    
    return registry
```

## Best Practices

1. **Consistent Usage**: Use global features consistently across all components

2. **Configuration First**: Always check feature flags and configuration before implementing business logic

3. **Structured Logging**: Use structured logging with consistent fields for all log entries

4. **Health Monitoring**: Implement health checks for all external dependencies

5. **Error Handling**: Use a consistent approach to error handling and reporting

6. **Internationalization**: Design with internationalization in mind from the beginning

7. **Feature Toggles**: Leverage feature flags for gradual rollout of new functionality

8. **Testing**: Include global features in testing scenarios, including testing with features enabled/disabled

## References

- [AWS Parameter Store Documentation](https://docs.aws.amazon.com/systems-manager/latest/userguide/systems-manager-parameter-store.html)
- [Python Logging Documentation](https://docs.python.org/3/library/logging.html)
- [Pydantic Documentation](https://docs.pydantic.dev/)
- [Feature Flags Best Practices](https://martinfowler.com/articles/feature-toggles.html)
- [AsyncIO Documentation](https://docs.python.org/3/library/asyncio.html)