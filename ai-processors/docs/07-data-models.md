# Data Models

**Version**: 1.0.0

## Overview

This document describes the data models used within the AI Processors system. Data models define the structure of the data used by the application, ensuring consistency and type safety throughout the codebase. The system uses Pydantic models for data validation, serialization, and documentation.

## Key Principles

1. **Type Safety**: Use strong typing for all data models
2. **Validation**: Implement validation rules at the model level
3. **Serialization**: Support JSON serialization/deserialization
4. **Documentation**: Include descriptive field documentation
5. **Versioning**: Support schema versioning and migrations
6. **Inheritance**: Use inheritance for shared fields and behavior
7. **Immutability**: Prefer immutable models where appropriate

## Base Models

All data models inherit from a common base model that provides shared functionality:

```python
from pydantic import BaseModel as PydanticBaseModel, Field, validator
from typing import Dict, List, Optional, Any, ClassVar
from datetime import datetime
import uuid
import json

class BaseModel(PydanticBaseModel):
    """Base model with common fields and functionality."""
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), description="Unique identifier")
    created_at: datetime = Field(default_factory=datetime.utcnow, description="Creation timestamp")
    updated_at: Optional[datetime] = Field(None, description="Last update timestamp")
    version: str = Field("1.0.0", description="Model schema version")
    
    # Schema version tracking for each model type
    schema_version: ClassVar[str] = "1.0.0"
    
    class Config:
        """Pydantic model configuration."""
        json_encoders = {
            datetime: lambda dt: dt.isoformat(),
            uuid.UUID: lambda id: str(id)
        }
        
    def to_dict(self) -> Dict[str, Any]:
        """Convert model to dictionary."""
        return self.dict(exclude_none=True)
    
    def to_json(self) -> str:
        """Convert model to JSON string."""
        return json.dumps(self.to_dict())
    
    @validator('updated_at', always=True)
    def set_updated_at(cls, v, values):
        """Set updated_at to current time if being updated."""
        if 'created_at' in values and values['created_at'] != v:
            return datetime.utcnow()
        return v
    
    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'BaseModel':
        """Create model instance from dictionary."""
        return cls(**data)
    
    @classmethod
    def from_json(cls, json_str: str) -> 'BaseModel':
        """Create model instance from JSON string."""
        return cls(**json.loads(json_str))
```

## Document Processing Models

### ProcessingJob

Represents a document processing job:

```python
from enum import Enum
from typing import Dict, List, Optional, Any
from pydantic import Field, validator
from datetime import datetime

from .base import BaseModel

class JobStatus(str, Enum):
    """Status of a processing job."""
    PENDING = "pending"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"

class JobPriority(str, Enum):
    """Priority of a processing job."""
    LOW = "low"
    NORMAL = "normal"
    HIGH = "high"
    URGENT = "urgent"

class ProcessingJob(BaseModel):
    """Document processing job model."""
    
    # Job type and metadata
    job_type: str = Field(..., description="Type of processing job")
    status: JobStatus = Field(default=JobStatus.PENDING, description="Current job status")
    priority: JobPriority = Field(default=JobPriority.NORMAL, description="Job priority level")
    
    # Document references
    document_ids: List[str] = Field(default_factory=list, description="IDs of documents being processed")
    
    # Configuration
    extraction_template_id: Optional[str] = Field(None, description="ID of extraction template to use")
    model_id: Optional[str] = Field(None, description="AI model ID to use for processing")
    settings: Dict[str, Any] = Field(default_factory=dict, description="Job-specific settings")
    
    # Tracking
    client_id: Optional[str] = Field(None, description="Client ID associated with this job")
    project_id: Optional[str] = Field(None, description="Project ID associated with this job")
    user_id: Optional[str] = Field(None, description="User who created the job")
    
    # Results and timing
    result_id: Optional[str] = Field(None, description="ID of the extraction result")
    started_at: Optional[datetime] = Field(None, description="When job processing started")
    completed_at: Optional[datetime] = Field(None, description="When job processing completed")
    error_message: Optional[str] = Field(None, description="Error message if job failed")
    
    # Schema version tracking
    schema_version: ClassVar[str] = "1.0.0"
    
    @validator('status')
    def update_timestamps(cls, status, values):
        """Update timestamps based on status changes."""
        current_time = datetime.utcnow()
        if status == JobStatus.PROCESSING and not values.get('started_at'):
            values['started_at'] = current_time
        elif status in [JobStatus.COMPLETED, JobStatus.FAILED] and not values.get('completed_at'):
            values['completed_at'] = current_time
        return status
```

### Document

Represents a document in the system:

```python
from enum import Enum
from typing import Dict, List, Optional, Any
from pydantic import Field, validator, HttpUrl
from datetime import datetime

from .base import BaseModel

class DocumentType(str, Enum):
    """Type of document."""
    LAB_RESULTS = "lab_results"
    CERTIFICATE_OF_ANALYSIS = "certificate_of_analysis"
    WAREHOUSE_RECEIVING = "warehouse_receiving"
    SHIPPING_DOCUMENT = "shipping_document"
    OTHER = "other"

class DocumentStatus(str, Enum):
    """Status of a document."""
    PENDING = "pending"
    PROCESSING = "processing"
    PROCESSED = "processed"
    FAILED = "failed"
    ARCHIVED = "archived"

class Document(BaseModel):
    """Document model."""
    
    # Document identifiers and metadata
    filename: str = Field(..., description="Original filename")
    document_type: DocumentType = Field(..., description="Type of document")
    mime_type: str = Field(..., description="MIME type of the document")
    status: DocumentStatus = Field(default=DocumentStatus.PENDING, description="Current document status")
    
    # Storage references
    storage_location: str = Field(..., description="S3 URI for the document")
    thumbnail_location: Optional[str] = Field(None, description="S3 URI for document thumbnail")
    
    # Document properties
    file_size: int = Field(..., description="Size of the document in bytes")
    page_count: Optional[int] = Field(None, description="Number of pages in the document")
    hash: Optional[str] = Field(None, description="SHA-256 hash of the document content")
    
    # Relationships
    client_id: Optional[str] = Field(None, description="Client ID associated with this document")
    project_id: Optional[str] = Field(None, description="Project ID associated with this document")
    job_ids: List[str] = Field(default_factory=list, description="Processing job IDs for this document")
    
    # User tracking
    uploaded_by: Optional[str] = Field(None, description="User ID who uploaded the document")
    
    # Custom metadata
    metadata: Dict[str, Any] = Field(default_factory=dict, description="Custom document metadata")
    
    # Schema version tracking
    schema_version: ClassVar[str] = "1.0.0"
    
    @property
    def filename_without_extension(self) -> str:
        """Get filename without extension."""
        return self.filename.rsplit('.', 1)[0] if '.' in self.filename else self.filename
    
    @property
    def extension(self) -> str:
        """Get file extension."""
        return self.filename.rsplit('.', 1)[1].lower() if '.' in self.filename else ""
```

### ExtractionResult

Represents the results of a document extraction:

```python
from typing import Dict, List, Optional, Any, Union
from pydantic import Field, validator
from datetime import datetime
import uuid

from .base import BaseModel

class ExtractionField(BaseModel):
    """Extracted field from a document."""
    
    name: str = Field(..., description="Field name")
    value: Union[str, int, float, bool, List, Dict] = Field(..., description="Extracted value")
    confidence: float = Field(..., ge=0.0, le=1.0, description="Confidence score (0-1)")
    
    # Optional metadata
    page_number: Optional[int] = Field(None, description="Page number where field was found")
    bounding_box: Optional[Dict[str, float]] = Field(None, description="Bounding box coordinates")
    raw_text: Optional[str] = Field(None, description="Raw text before normalization")
    
    # Verification information
    verified: bool = Field(default=False, description="Whether the field has been verified")
    verified_by: Optional[str] = Field(None, description="User ID who verified this field")
    verified_at: Optional[datetime] = Field(None, description="When the field was verified")
    original_value: Optional[Any] = Field(None, description="Original value before correction")
    
    # Schema version
    schema_version: ClassVar[str] = "1.0.0"

class ExtractionResult(BaseModel):
    """Document extraction result model."""
    
    # Job and document references
    job_id: str = Field(..., description="ID of the processing job")
    document_id: str = Field(..., description="ID of the processed document")
    
    # Extracted content
    fields: List[ExtractionField] = Field(default_factory=list, description="Extracted fields")
    text_content: Optional[str] = Field(None, description="Full extracted text content")
    
    # Extraction metadata
    model_id: str = Field(..., description="AI model used for extraction")
    extraction_template_id: Optional[str] = Field(None, description="Template used for extraction")
    processing_time: float = Field(..., description="Processing time in seconds")
    
    # Confidence and quality metrics
    overall_confidence: float = Field(..., ge=0.0, le=1.0, description="Overall confidence score (0-1)")
    quality_metrics: Dict[str, Any] = Field(default_factory=dict, description="Quality assessment metrics")
    
    # Raw AI output and metadata
    raw_ai_response: Optional[Dict[str, Any]] = Field(None, description="Raw AI model response")
    prompt_template: Optional[str] = Field(None, description="Prompt template used")
    
    # Status and verification
    verified: bool = Field(default=False, description="Whether all fields have been verified")
    verified_by: Optional[str] = Field(None, description="User ID who verified this result")
    verified_at: Optional[datetime] = Field(None, description="When the result was verified")
    
    # Schema version
    schema_version: ClassVar[str] = "1.0.0"
    
    @validator('fields')
    def check_field_names(cls, fields):
        """Ensure field names are unique."""
        names = [field.name for field in fields]
        if len(names) != len(set(names)):
            raise ValueError("Field names must be unique within an extraction result")
        return fields
    
    @property
    def verified_fields_count(self) -> int:
        """Count number of verified fields."""
        return sum(1 for field in self.fields if field.verified)
    
    @property
    def is_fully_verified(self) -> bool:
        """Check if all fields are verified."""
        return all(field.verified for field in self.fields) if self.fields else False
    
    @property
    def low_confidence_fields(self) -> List[ExtractionField]:
        """Get fields with low confidence scores."""
        threshold = 0.8  # Configurable threshold
        return [field for field in self.fields if field.confidence < threshold]
```

## AI Service Models

### ModelRegistry

Represents available AI models:

```python
from typing import Dict, List, Optional, Set, Any
from enum import Enum
from pydantic import Field, validator
from datetime import datetime

from .base import BaseModel

class ModelCapability(str, Enum):
    """Capabilities of an AI model."""
    TEXT = "text"
    VISION = "vision"
    EMBEDDING = "embedding"
    DOCUMENT = "document"
    TABLE = "table"

class ModelProvider(str, Enum):
    """AI model providers."""
    ANTHROPIC = "anthropic"
    OPENAI = "openai"
    GOOGLE = "google"
    INTERNAL = "internal"
    OTHER = "other"

class AIModel(BaseModel):
    """AI model metadata."""
    
    # Model identifiers
    name: str = Field(..., description="Human-readable model name")
    provider: ModelProvider = Field(..., description="Model provider")
    provider_model_id: str = Field(..., description="Provider's model identifier")
    
    # Capabilities and limits
    capabilities: List[ModelCapability] = Field(..., description="Model capabilities")
    max_input_tokens: Optional[int] = Field(None, description="Maximum input token count")
    max_output_tokens: Optional[int] = Field(None, description="Maximum output token count")
    
    # Performance characteristics
    throughput_tokens_per_second: Optional[float] = Field(None, description="Approximate throughput")
    cost_per_1k_tokens_input: Optional[float] = Field(None, description="Cost per 1k input tokens")
    cost_per_1k_tokens_output: Optional[float] = Field(None, description="Cost per 1k output tokens")
    
    # Quality metrics
    accuracy_score: Optional[float] = Field(None, ge=0.0, le=1.0, description="Overall accuracy score")
    domain_scores: Dict[str, float] = Field(default_factory=dict, description="Domain-specific accuracy scores")
    
    # Status and versioning
    active: bool = Field(default=True, description="Whether model is active")
    deprecated: bool = Field(default=False, description="Whether model is deprecated")
    api_version: Optional[str] = Field(None, description="API version for this model")
    
    # Usage tracking
    usage_count: int = Field(default=0, description="Number of times model has been used")
    last_used_at: Optional[datetime] = Field(None, description="When model was last used")
    
    # Schema version
    schema_version: ClassVar[str] = "1.0.0"
    
    @property
    def has_capability(self, capability: ModelCapability) -> bool:
        """Check if model has a specific capability."""
        return capability in self.capabilities
    
    @property
    def is_available(self) -> bool:
        """Check if model is available for use."""
        return self.active and not self.deprecated
    
    @validator('capabilities')
    def validate_capabilities(cls, capabilities):
        """Ensure capabilities are unique."""
        return list(set(capabilities))
```

### PromptTemplate

Represents a prompt template for AI models:

```python
from typing import Dict, List, Optional, Any, Set
from enum import Enum
from pydantic import Field, validator, root_validator
from datetime import datetime

from .base import BaseModel

class PromptType(str, Enum):
    """Types of prompt templates."""
    DOCUMENT_EXTRACTION = "document_extraction"
    TEXT_GENERATION = "text_generation"
    CLASSIFICATION = "classification"
    QUESTION_ANSWERING = "question_answering"
    EMBEDDING = "embedding"
    CUSTOM = "custom"

class PromptVersion(BaseModel):
    """Version of a prompt template."""
    
    version: str = Field(..., description="Version number (semantic versioning)")
    template: str = Field(..., description="The prompt template text")
    created_at: datetime = Field(default_factory=datetime.utcnow, description="Creation timestamp")
    created_by: Optional[str] = Field(None, description="User ID who created this version")
    comments: Optional[str] = Field(None, description="Version comments")
    
    # Schema version
    schema_version: ClassVar[str] = "1.0.0"

class PromptTemplate(BaseModel):
    """Prompt template model."""
    
    # Template metadata
    name: str = Field(..., description="Template name")
    description: str = Field(..., description="Template description")
    prompt_type: PromptType = Field(..., description="Type of prompt")
    
    # Template content and placeholders
    template: str = Field(..., description="Current active template text")
    placeholders: List[str] = Field(default_factory=list, description="Required placeholders")
    
    # Versioning
    current_version: str = Field(default="1.0.0", description="Current active version")
    versions: Dict[str, PromptVersion] = Field(default_factory=dict, description="Version history")
    
    # Usage metadata
    compatible_models: List[str] = Field(default_factory=list, description="Compatible model IDs")
    tags: List[str] = Field(default_factory=list, description="Categorization tags")
    
    # Performance tracking
    usage_count: int = Field(default=0, description="Times this template has been used")
    average_tokens: Optional[int] = Field(None, description="Average token count when rendered")
    success_rate: Optional[float] = Field(None, ge=0.0, le=1.0, description="Success rate of this template")
    
    # Access control
    owner_id: Optional[str] = Field(None, description="User/team that owns this template")
    is_public: bool = Field(default=True, description="Whether template is publicly available")
    
    # Schema version
    schema_version: ClassVar[str] = "1.0.0"
    
    @validator('placeholders', pre=True)
    def extract_placeholders(cls, v, values):
        """Extract placeholders from template if not provided."""
        if not v and 'template' in values:
            import re
            # Extract placeholders like {{placeholder}}
            placeholders = re.findall(r'{{([^}]+)}}', values['template'])
            return list(set(placeholders))
        return v
    
    @root_validator
    def validate_versions(cls, values):
        """Ensure current version exists in versions."""
        versions = values.get('versions', {})
        current = values.get('current_version')
        if current and current not in versions:
            # Create version entry for current version
            versions[current] = PromptVersion(
                version=current,
                template=values.get('template', ''),
                created_at=datetime.utcnow()
            )
            values['versions'] = versions
        return values
    
    def add_version(self, template: str, version: str, created_by: Optional[str] = None, comments: Optional[str] = None) -> None:
        """Add a new version of the template."""
        if version in self.versions:
            raise ValueError(f"Version {version} already exists")
        
        # Create new version
        self.versions[version] = PromptVersion(
            version=version,
            template=template,
            created_by=created_by,
            comments=comments
        )
        
        # Update current version and template
        self.current_version = version
        self.template = template
        
        # Extract placeholders from new template
        import re
        self.placeholders = list(set(re.findall(r'{{([^}]+)}}', template)))
    
    def render(self, **kwargs) -> str:
        """Render the template with provided parameters."""
        template = self.template
        missing = []
        
        # Replace placeholders
        for placeholder in self.placeholders:
            if placeholder in kwargs:
                value = kwargs[placeholder]
                template = template.replace(f"{{{{{placeholder}}}}}", str(value))
            else:
                missing.append(placeholder)
        
        # Check for missing placeholders
        if missing:
            raise ValueError(f"Missing required placeholders: {', '.join(missing)}")
        
        return template
```

### ExtractionTemplate

Represents a template for document extraction:

```python
from typing import Dict, List, Optional, Any, Set, Union
from enum import Enum
from pydantic import Field, validator
from datetime import datetime

from .base import BaseModel
from .prompt_template import PromptTemplate

class FieldType(str, Enum):
    """Types of extraction fields."""
    TEXT = "text"
    NUMBER = "number"
    DATE = "date"
    BOOLEAN = "boolean"
    LIST = "list"
    TABLE = "table"
    CUSTOM = "custom"

class ValidationRule(str, Enum):
    """Validation rules for extracted fields."""
    REQUIRED = "required"
    MIN_LENGTH = "min_length"
    MAX_LENGTH = "max_length"
    REGEX = "regex"
    MIN_VALUE = "min_value"
    MAX_VALUE = "max_value"
    DATE_FORMAT = "date_format"
    ALLOWED_VALUES = "allowed_values"
    CUSTOM = "custom"

class ExtractionField(BaseModel):
    """Definition of a field to be extracted."""
    
    name: str = Field(..., description="Field name")
    display_name: str = Field(..., description="Human-readable field name")
    field_type: FieldType = Field(..., description="Field data type")
    description: Optional[str] = Field(None, description="Field description")
    
    # Extraction guidance
    example_values: List[str] = Field(default_factory=list, description="Example values")
    extraction_hints: Optional[str] = Field(None, description="Hints for AI extraction")
    
    # Validation rules
    validation_rules: Dict[ValidationRule, Any] = Field(default_factory=dict, description="Validation rules")
    
    # Presentation
    priority: int = Field(default=0, description="Display priority (lower = higher priority)")
    group: Optional[str] = Field(None, description="Field grouping")
    
    # Flags
    is_required: bool = Field(default=True, description="Whether field is required")
    is_sensitive: bool = Field(default=False, description="Whether field contains sensitive information")
    add_to_notes: bool = Field(default=False, description="Whether to add to notes if found")
    
    # Schema version
    schema_version: ClassVar[str] = "1.0.0"

class ExtractionTemplate(BaseModel):
    """Template for document extraction."""
    
    # Template metadata
    name: str = Field(..., description="Template name")
    description: str = Field(..., description="Template description")
    document_type: str = Field(..., description="Document type this template applies to")
    
    # Fields to extract
    fields: List[ExtractionField] = Field(..., description="Fields to extract")
    
    # Associated prompt template
    prompt_template_id: Optional[str] = Field(None, description="Associated prompt template ID")
    prompt_template: Optional[PromptTemplate] = Field(None, description="Inline prompt template")
    
    # Configuration
    preferred_model_id: Optional[str] = Field(None, description="Preferred AI model ID")
    fallback_model_ids: List[str] = Field(default_factory=list, description="Fallback model IDs")
    confidence_threshold: float = Field(default=0.7, ge=0.0, le=1.0, description="Minimum confidence threshold")
    
    # Client and project associations
    client_id: Optional[str] = Field(None, description="Client ID this template is for")
    client_specific_instructions: Optional[str] = Field(None, description="Client-specific instructions")
    
    # Access control
    owner_id: Optional[str] = Field(None, description="User/team that owns this template")
    is_public: bool = Field(default=True, description="Whether template is publicly available")
    
    # Usage stats
    usage_count: int = Field(default=0, description="Number of times template has been used")
    success_rate: Optional[float] = Field(None, ge=0.0, le=1.0, description="Success rate of this template")
    
    # Schema version
    schema_version: ClassVar[str] = "1.0.0"
    
    @validator('fields')
    def validate_field_names(cls, fields):
        """Ensure field names are unique."""
        names = [field.name for field in fields]
        if len(names) != len(set(names)):
            raise ValueError("Field names must be unique within a template")
        return fields
    
    def get_field(self, field_name: str) -> Optional[ExtractionField]:
        """Get a field by name."""
        for field in self.fields:
            if field.name == field_name:
                return field
        return None
    
    @property
    def required_fields(self) -> List[ExtractionField]:
        """Get required fields."""
        return [field for field in self.fields if field.is_required]
    
    @property
    def sensitive_fields(self) -> List[ExtractionField]:
        """Get sensitive fields."""
        return [field for field in self.fields if field.is_sensitive]
```

## Configuration Models

### ApiKey

Represents an API key for external services:

```python
from typing import Dict, List, Optional, Set, Any
from enum import Enum
from pydantic import Field, validator
from datetime import datetime, timedelta
import uuid

from .base import BaseModel

class ApiKeyStatus(str, Enum):
    """Status of an API key."""
    ACTIVE = "active"
    INACTIVE = "inactive"
    REVOKED = "revoked"
    EXPIRED = "expired"

class ApiKeyProvider(str, Enum):
    """API providers."""
    ANTHROPIC = "anthropic"
    OPENAI = "openai"
    GOOGLE = "google"
    AWS = "aws"
    OTHER = "other"

class ApiKey(BaseModel):
    """API key for external services."""
    
    # Key identifier and type
    key_name: str = Field(..., description="Name of the key")
    provider: ApiKeyProvider = Field(..., description="API provider")
    environment: str = Field(..., description="Environment (e.g., production, staging)")
    
    # Key data - only last 4 characters are stored for reference
    key_last_chars: str = Field(..., min_length=4, max_length=4, description="Last 4 characters of the key")
    key_hash: str = Field(..., description="Hash of the complete key for verification")
    
    # Status and usage limits
    status: ApiKeyStatus = Field(default=ApiKeyStatus.ACTIVE, description="Current key status")
    expires_at: Optional[datetime] = Field(None, description="Expiration timestamp")
    monthly_quota: Optional[float] = Field(None, description="Monthly quota in currency units")
    rate_limit: Optional[int] = Field(None, description="API calls per minute limit")
    
    # Usage tracking
    last_used_at: Optional[datetime] = Field(None, description="When key was last used")
    current_month_usage: float = Field(default=0, description="Current month usage in currency units")
    total_usage: float = Field(default=0, description="Total usage in currency units")
    
    # Access control
    created_by: Optional[str] = Field(None, description="User who created this key")
    owner_id: Optional[str] = Field(None, description="Team/service that owns this key")
    restricted_models: List[str] = Field(default_factory=list, description="Models restricted from using this key")
    
    # Schema version
    schema_version: ClassVar[str] = "1.0.0"
    
    @property
    def is_active(self) -> bool:
        """Check if the API key is active and not expired."""
        if self.status != ApiKeyStatus.ACTIVE:
            return False
        if self.expires_at and self.expires_at < datetime.utcnow():
            return False
        return True
    
    @property
    def is_over_quota(self) -> bool:
        """Check if the API key is over its monthly quota."""
        if not self.monthly_quota:
            return False
        return self.current_month_usage >= self.monthly_quota
    
    @classmethod
    def create(cls, key_value: str, key_name: str, provider: ApiKeyProvider, environment: str, **kwargs) -> 'ApiKey':
        """Create a new API key record."""
        import hashlib
        
        # Hash the key for storage
        key_hash = hashlib.sha256(key_value.encode()).hexdigest()
        key_last_chars = key_value[-4:]
        
        return cls(
            key_name=key_name,
            provider=provider,
            environment=environment,
            key_last_chars=key_last_chars,
            key_hash=key_hash,
            **kwargs
        )
    
    def verify_key(self, key_value: str) -> bool:
        """Verify a key value against this record."""
        import hashlib
        
        # Check if key's last 4 chars match
        if key_value[-4:] != self.key_last_chars:
            return False
        
        # Check if hash matches
        key_hash = hashlib.sha256(key_value.encode()).hexdigest()
        return key_hash == self.key_hash
```

### SystemConfig

Represents system configuration:

```python
from typing import Dict, List, Optional, Any, Union
from enum import Enum
from pydantic import Field, validator
from datetime import datetime

from .base import BaseModel

class ConfigCategory(str, Enum):
    """Categories of system configuration."""
    AI_SERVICES = "ai_services"
    DOCUMENT_PROCESSING = "document_processing"
    STORAGE = "storage"
    SECURITY = "security"
    PERFORMANCE = "performance"
    LOGGING = "logging"
    INTEGRATION = "integration"
    UI = "ui"
    GENERAL = "general"

class ConfigValueType(str, Enum):
    """Types of configuration values."""
    STRING = "string"
    NUMBER = "number"
    BOOLEAN = "boolean"
    JSON = "json"
    SECRET = "secret"

class ConfigEnvironment(str, Enum):
    """System environments."""
    DEVELOPMENT = "development"
    TESTING = "testing"
    STAGING = "staging"
    PRODUCTION = "production"
    ANY = "any"

class ConfigSetting(BaseModel):
    """Individual configuration setting."""
    
    # Setting metadata
    key: str = Field(..., description="Configuration key")
    display_name: str = Field(..., description="Human-readable setting name")
    description: Optional[str] = Field(None, description="Setting description")
    
    # Value data
    value: Union[str, int, float, bool, Dict, List] = Field(..., description="Configuration value")
    value_type: ConfigValueType = Field(..., description="Type of value")
    is_secret: bool = Field(default=False, description="Whether value is sensitive")
    
    # Categorization
    category: ConfigCategory = Field(..., description="Configuration category")
    environment: ConfigEnvironment = Field(default=ConfigEnvironment.ANY, description="Applicable environment")
    
    # Management
    last_modified: datetime = Field(default_factory=datetime.utcnow, description="Last modification timestamp")
    modified_by: Optional[str] = Field(None, description="User who last modified this setting")
    
    # Validation
    allowed_values: Optional[List[Any]] = Field(None, description="List of allowed values")
    min_value: Optional[Union[int, float]] = Field(None, description="Minimum value")
    max_value: Optional[Union[int, float]] = Field(None, description="Maximum value")
    pattern: Optional[str] = Field(None, description="Regex pattern for validation")
    
    # Schema version
    schema_version: ClassVar[str] = "1.0.0"
    
    @validator('value')
    def validate_value_type(cls, v, values):
        """Validate value matches its declared type."""
        value_type = values.get('value_type')
        if value_type == ConfigValueType.STRING and not isinstance(v, str):
            raise ValueError("Value must be a string")
        elif value_type == ConfigValueType.NUMBER and not isinstance(v, (int, float)):
            raise ValueError("Value must be a number")
        elif value_type == ConfigValueType.BOOLEAN and not isinstance(v, bool):
            raise ValueError("Value must be a boolean")
        elif value_type == ConfigValueType.JSON and not isinstance(v, (dict, list)):
            raise ValueError("Value must be a valid JSON object or array")
        
        return v
    
    @validator('value')
    def validate_value_constraints(cls, v, values):
        """Validate value against constraints."""
        # Check allowed values
        allowed_values = values.get('allowed_values')
        if allowed_values is not None and v not in allowed_values:
            raise ValueError(f"Value must be one of: {', '.join(map(str, allowed_values))}")
        
        # Check min/max for numeric values
        if isinstance(v, (int, float)):
            min_value = values.get('min_value')
            if min_value is not None and v < min_value:
                raise ValueError(f"Value must be at least {min_value}")
            
            max_value = values.get('max_value')
            if max_value is not None and v > max_value:
                raise ValueError(f"Value must be at most {max_value}")
        
        # Check pattern for string values
        if isinstance(v, str) and values.get('pattern'):
            import re
            pattern = values.get('pattern')
            if not re.match(pattern, v):
                raise ValueError(f"Value must match pattern: {pattern}")
        
        return v

class SystemConfig(BaseModel):
    """System configuration container."""
    
    # Configuration metadata
    name: str = Field(..., description="Configuration name")
    description: Optional[str] = Field(None, description="Configuration description")
    environment: ConfigEnvironment = Field(..., description="Target environment")
    
    # Settings
    settings: Dict[str, ConfigSetting] = Field(default_factory=dict, description="Configuration settings")
    
    # Control
    is_active: bool = Field(default=True, description="Whether this configuration is active")
    
    # History
    created_at: datetime = Field(default_factory=datetime.utcnow, description="Creation timestamp")
    created_by: Optional[str] = Field(None, description="User who created this configuration")
    last_modified: datetime = Field(default_factory=datetime.utcnow, description="Last modification timestamp")
    modified_by: Optional[str] = Field(None, description="User who last modified this configuration")
    
    # Schema version
    schema_version: ClassVar[str] = "1.0.0"
    
    def get_value(self, key: str, default: Any = None) -> Any:
        """Get a configuration value by key."""
        setting = self.settings.get(key)
        if setting is None:
            return default
        return setting.value
    
    def set_value(self, key: str, value: Any, modified_by: Optional[str] = None) -> None:
        """Set a configuration value."""
        if key not in self.settings:
            raise ValueError(f"Setting with key '{key}' not found")
        
        setting = self.settings[key]
        
        # Validate value type and constraints
        if isinstance(value, type(setting.value)):
            setting.value = value
            setting.last_modified = datetime.utcnow()
            setting.modified_by = modified_by
            
            # Update config last_modified
            self.last_modified = datetime.utcnow()
            self.modified_by = modified_by
        else:
            raise ValueError(f"Value type {type(value)} doesn't match expected type {type(setting.value)}")
    
    def get_category_settings(self, category: ConfigCategory) -> Dict[str, ConfigSetting]:
        """Get all settings in a category."""
        return {k: v for k, v in self.settings.items() if v.category == category}
```

## Migration Support

The system includes support for schema migrations as models evolve:

```python
from typing import Dict, Any, Type, Callable, List, Optional
from pydantic import BaseModel

# Type definitions
SchemaVersion = str
ModelType = Type[BaseModel]
MigrationFunction = Callable[[Dict[str, Any]], Dict[str, Any]]

class SchemaRegistry:
    """Registry of schema versions and migrations."""
    
    def __init__(self):
        """Initialize registry."""
        self.models: Dict[str, Dict[SchemaVersion, ModelType]] = {}
        self.migrations: Dict[str, Dict[SchemaVersion, MigrationFunction]] = {}
    
    def register_model(self, model_name: str, version: SchemaVersion, model_class: ModelType) -> None:
        """Register a model version."""
        if model_name not in self.models:
            self.models[model_name] = {}
        self.models[model_name][version] = model_class
    
    def register_migration(self, model_name: str, from_version: SchemaVersion, to_version: SchemaVersion, 
                           migration_fn: MigrationFunction) -> None:
        """Register a migration between versions."""
        if model_name not in self.migrations:
            self.migrations[model_name] = {}
        self.migrations[model_name][f"{from_version}_to_{to_version}"] = migration_fn
    
    def get_latest_version(self, model_name: str) -> Optional[SchemaVersion]:
        """Get the latest version of a model."""
        if model_name not in self.models or not self.models[model_name]:
            return None
        
        versions = list(self.models[model_name].keys())
        versions.sort(key=lambda v: [int(x) for x in v.split('.')])
        return versions[-1]
    
    def get_model_class(self, model_name: str, version: Optional[SchemaVersion] = None) -> Optional[ModelType]:
        """Get model class for a specific version."""
        if model_name not in self.models:
            return None
        
        if version is None:
            version = self.get_latest_version(model_name)
            if version is None:
                return None
        
        return self.models[model_name].get(version)
    
    def migrate_data(self, model_name: str, data: Dict[str, Any], target_version: Optional[SchemaVersion] = None) -> Dict[str, Any]:
        """Migrate data to the target version."""
        if 'version' not in data:
            raise ValueError("Data is missing version field")
        
        current_version = data['version']
        
        if target_version is None:
            target_version = self.get_latest_version(model_name)
            if target_version is None:
                return data
        
        # Already at target version
        if current_version == target_version:
            return data
        
        # Sort versions to build migration path
        all_versions = list(self.models.get(model_name, {}).keys())
        all_versions.sort(key=lambda v: [int(x) for x in v.split('.')])
        
        # Get indices
        try:
            current_idx = all_versions.index(current_version)
            target_idx = all_versions.index(target_version)
        except ValueError:
            raise ValueError(f"Cannot migrate: unknown version (current: {current_version}, target: {target_version})")
        
        # Determine direction
        if current_idx < target_idx:
            # Forward migration
            versions = all_versions[current_idx:target_idx+1]
            migrated_data = data.copy()
            
            for i in range(len(versions) - 1):
                from_ver = versions[i]
                to_ver = versions[i+1]
                migration_key = f"{from_ver}_to_{to_ver}"
                
                if model_name in self.migrations and migration_key in self.migrations[model_name]:
                    migration_fn = self.migrations[model_name][migration_key]
                    migrated_data = migration_fn(migrated_data)
                    migrated_data['version'] = to_ver
                else:
                    raise ValueError(f"No migration path from {from_ver} to {to_ver} for {model_name}")
            
            return migrated_data
        else:
            # Backward migration
            raise ValueError("Backward migration not supported")
```

## Best Practices

1. **Validation Rules**:
   - Always define validation rules at the model level
   - Use Pydantic validators for complex validations
   - Document validation requirements clearly

2. **Documentation**:
   - Include detailed descriptions for all fields
   - Document example values and acceptable ranges
   - Include context and usage information

3. **Versioning**:
   - Include version field in all models
   - Implement migration paths between versions
   - Maintain backward compatibility when possible

4. **Performance**:
   - Consider field access patterns when designing models
   - Use appropriate data types for memory efficiency
   - Be mindful of serialization/deserialization overhead

5. **Security**:
   - Mark sensitive fields appropriately
   - Implement field-level access control
   - Consider data retention policies for sensitive data

## References

1. [Pydantic Documentation](https://pydantic-docs.helpmanual.io/)
2. [JSON Schema](https://json-schema.org/)
3. [AWS DynamoDB Data Modeling](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.NamingRulesDataTypes.html)
4. [Python Type Hints](https://docs.python.org/3/library/typing.html)
5. [Data Model Patterns](https://martinfowler.com/eaaCatalog/)