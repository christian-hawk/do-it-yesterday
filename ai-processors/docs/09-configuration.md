# Configuration Management

**Version**: 1.0.0

## Overview

This document describes the configuration management approach for the AI Processors system. Configuration management ensures that the system can be easily configured for different environments, clients, and use cases without code changes. The system uses a combination of AWS Parameter Store, environment variables, and configuration files to manage settings.

## Key Principles

1. **Environment Separation**: Maintain separate configurations for development, testing, staging, and production
2. **Secure Storage**: Store sensitive configuration data securely using AWS Parameter Store
3. **Hierarchical Structure**: Organize configuration in a hierarchical structure for clarity
4. **Default Values**: Provide sensible defaults for all configuration parameters
5. **Validation**: Validate configuration values to prevent misconfigurations
6. **Dynamic Updates**: Support dynamic configuration updates without service restarts where possible
7. **Documentation**: Document all configuration parameters with descriptions and examples

## Configuration Sources

The system uses the following configuration sources, with later sources overriding earlier ones:

1. **Default Values**: Hard-coded sensible defaults
2. **Configuration Files**: YAML/JSON files for static configuration
3. **Environment Variables**: For runtime and environment-specific settings
4. **AWS Parameter Store**: For secure and centralized configuration
5. **DynamoDB**: For dynamic, runtime-adjustable configuration

## Configuration Structure

The configuration is organized hierarchically with the following top-level categories:

```
config/
├── logging/           # Logging configuration
├── ai/                # AI service configuration
│   ├── models/        # AI model settings
│   └── providers/     # AI provider settings
├── storage/           # Storage configuration
├── database/          # Database settings
├── api/               # API settings
├── security/          # Security settings
├── processing/        # Document processing settings
└── clients/           # Client-specific configurations
```

## Configuration Implementation

The configuration module provides a unified interface to access configuration from different sources:

```python
from typing import Any, Dict, List, Optional, Union, Type, TypeVar, Generic, cast
import os
import json
import yaml
import boto3
import logging
from pydantic import BaseModel, Field, validator
from functools import lru_cache
from enum import Enum
import threading

# Type for configuration value
T = TypeVar('T')

class ConfigType(str, Enum):
    """Types of configuration values."""
    STRING = "string"
    INTEGER = "integer"
    FLOAT = "float"
    BOOLEAN = "boolean"
    DICT = "dict"
    LIST = "list"
    SECRET = "secret"

class ConfigDefinition(BaseModel):
    """Definition of a configuration parameter."""
    
    name: str = Field(..., description="Configuration parameter name")
    description: str = Field(..., description="Description of the parameter")
    type: ConfigType = Field(..., description="Type of the parameter value")
    default: Optional[Any] = Field(None, description="Default value")
    required: bool = Field(False, description="Whether the parameter is required")
    validation: Optional[Dict[str, Any]] = Field(None, description="Validation rules")
    
    # Validation-specific fields
    min_value: Optional[Union[int, float]] = Field(None, description="Minimum value for numeric types")
    max_value: Optional[Union[int, float]] = Field(None, description="Maximum value for numeric types")
    allowed_values: Optional[List[Any]] = Field(None, description="List of allowed values")
    pattern: Optional[str] = Field(None, description="Regex pattern for string validation")

class ConfigSource:
    """Base class for configuration sources."""
    
    def __init__(self, name: str, priority: int):
        """
        Initialize configuration source.
        
        Args:
            name: Name of the configuration source
            priority: Priority of the source (higher priority overrides lower)
        """
        self.name = name
        self.priority = priority
        self.logger = logging.getLogger(f"config.{name}")
    
    def get(self, key: str, default: Optional[T] = None) -> Optional[T]:
        """
        Get configuration value.
        
        Args:
            key: Configuration key
            default: Default value if key is not found
            
        Returns:
            Configuration value or default
        """
        raise NotImplementedError("Subclasses must implement get method")
    
    def set(self, key: str, value: Any) -> None:
        """
        Set configuration value.
        
        Args:
            key: Configuration key
            value: Configuration value
        """
        raise NotImplementedError("Subclasses must implement set method")
    
    def exists(self, key: str) -> bool:
        """
        Check if configuration key exists.
        
        Args:
            key: Configuration key
            
        Returns:
            True if key exists, False otherwise
        """
        raise NotImplementedError("Subclasses must implement exists method")
    
    def __repr__(self) -> str:
        return f"{self.__class__.__name__}(name={self.name}, priority={self.priority})"

class DefaultConfigSource(ConfigSource):
    """Default configuration values."""
    
    def __init__(self, defaults: Dict[str, Any]):
        """
        Initialize default configuration source.
        
        Args:
            defaults: Dictionary of default values
        """
        super().__init__("defaults", 0)
        self.defaults = defaults
    
    def get(self, key: str, default: Optional[T] = None) -> Optional[T]:
        """Get default configuration value."""
        value = self.defaults.get(key, default)
        self.logger.debug(f"Getting '{key}' from defaults: {value}")
        return value
    
    def set(self, key: str, value: Any) -> None:
        """Set default configuration value."""
        self.logger.debug(f"Setting '{key}' in defaults: {value}")
        self.defaults[key] = value
    
    def exists(self, key: str) -> bool:
        """Check if default configuration key exists."""
        return key in self.defaults

class EnvironmentConfigSource(ConfigSource):
    """Environment variables configuration source."""
    
    def __init__(self, prefix: str = "APP_"):
        """
        Initialize environment configuration source.
        
        Args:
            prefix: Prefix for environment variables
        """
        super().__init__("environment", 10)
        self.prefix = prefix
    
    def _env_key(self, key: str) -> str:
        """Convert configuration key to environment variable name."""
        # Convert nested keys to uppercase with underscores
        # e.g., "database.host" -> "APP_DATABASE_HOST"
        env_key = key.replace(".", "_").upper()
        if not env_key.startswith(self.prefix):
            env_key = f"{self.prefix}{env_key}"
        return env_key
    
    def _parse_value(self, value: str, key: str) -> Any:
        """Parse string value to appropriate type."""
        if value.lower() in ("true", "yes", "1"):
            return True
        elif value.lower() in ("false", "no", "0"):
            return False
        
        try:
            # Try to parse as integer
            return int(value)
        except ValueError:
            pass
        
        try:
            # Try to parse as float
            return float(value)
        except ValueError:
            pass
        
        try:
            # Try to parse as JSON
            return json.loads(value)
        except json.JSONDecodeError:
            pass
        
        # Return as string
        return value
    
    def get(self, key: str, default: Optional[T] = None) -> Optional[T]:
        """Get configuration value from environment."""
        env_key = self._env_key(key)
        value = os.environ.get(env_key)
        
        if value is None:
            return default
        
        parsed_value = self._parse_value(value, key)
        self.logger.debug(f"Getting '{key}' from environment: {parsed_value}")
        return cast(T, parsed_value)
    
    def set(self, key: str, value: Any) -> None:
        """Set configuration value in environment."""
        env_key = self._env_key(key)
        os.environ[env_key] = str(value)
        self.logger.debug(f"Setting '{key}' in environment: {value}")
    
    def exists(self, key: str) -> bool:
        """Check if configuration key exists in environment."""
        env_key = self._env_key(key)
        return env_key in os.environ

class FileConfigSource(ConfigSource):
    """File-based configuration source."""
    
    def __init__(self, file_path: str):
        """
        Initialize file configuration source.
        
        Args:
            file_path: Path to configuration file
        """
        super().__init__("file", 5)
        self.file_path = file_path
        self.config = {}
        self._load_config()
    
    def _load_config(self) -> None:
        """Load configuration from file."""
        try:
            if not os.path.exists(self.file_path):
                self.logger.warning(f"Configuration file not found: {self.file_path}")
                return
            
            with open(self.file_path, "r") as f:
                if self.file_path.endswith((".yaml", ".yml")):
                    self.config = yaml.safe_load(f)
                elif self.file_path.endswith(".json"):
                    self.config = json.load(f)
                else:
                    self.logger.error(f"Unsupported configuration file format: {self.file_path}")
                    return
            
            self.logger.info(f"Loaded configuration from {self.file_path}")
        except Exception as e:
            self.logger.error(f"Error loading configuration from {self.file_path}: {str(e)}")
    
    def _get_nested(self, data: Dict[str, Any], keys: List[str], default: Optional[T] = None) -> Optional[T]:
        """Get nested value from dictionary."""
        current = data
        
        for key in keys[:-1]:
            if not isinstance(current, dict) or key not in current:
                return default
            current = current[key]
        
        if not isinstance(current, dict) or keys[-1] not in current:
            return default
        
        return cast(T, current[keys[-1]])
    
    def get(self, key: str, default: Optional[T] = None) -> Optional[T]:
        """Get configuration value from file."""
        keys = key.split(".")
        value = self._get_nested(self.config, keys, default)
        self.logger.debug(f"Getting '{key}' from file: {value}")
        return value
    
    def set(self, key: str, value: Any) -> None:
        """Set configuration value in file."""
        keys = key.split(".")
        current = self.config
        
        # Navigate to the parent dictionary
        for key_part in keys[:-1]:
            if key_part not in current:
                current[key_part] = {}
            current = current[key_part]
        
        # Set the value
        current[keys[-1]] = value
        self.logger.debug(f"Setting '{key}' in file: {value}")
        
        # Save the configuration
        try:
            with open(self.file_path, "w") as f:
                if self.file_path.endswith((".yaml", ".yml")):
                    yaml.dump(self.config, f, default_flow_style=False)
                elif self.file_path.endswith(".json"):
                    json.dump(self.config, f, indent=2)
            
            self.logger.debug(f"Saved configuration to {self.file_path}")
        except Exception as e:
            self.logger.error(f"Error saving configuration to {self.file_path}: {str(e)}")
    
    def exists(self, key: str) -> bool:
        """Check if configuration key exists in file."""
        keys = key.split(".")
        current = self.config
        
        for key_part in keys[:-1]:
            if not isinstance(current, dict) or key_part not in current:
                return False
            current = current[key_part]
        
        return isinstance(current, dict) and keys[-1] in current

class ParameterStoreConfigSource(ConfigSource):
    """AWS Parameter Store configuration source."""
    
    def __init__(self, path_prefix: str = "/ai-processors/"):
        """
        Initialize Parameter Store configuration source.
        
        Args:
            path_prefix: Prefix for parameter store paths
        """
        super().__init__("parameter_store", 15)
        self.path_prefix = path_prefix
        self.ssm = boto3.client("ssm")
        self.cache = {}
        self.cache_lock = threading.Lock()
    
    def _parameter_name(self, key: str) -> str:
        """Convert configuration key to Parameter Store name."""
        # Convert nested keys to slash-separated path
        # e.g., "database.host" -> "/ai-processors/database/host"
        param_name = key.replace(".", "/")
        if not param_name.startswith(self.path_prefix):
            if not self.path_prefix.endswith("/"):
                param_name = f"{self.path_prefix}/{param_name}"
            else:
                param_name = f"{self.path_prefix}{param_name}"
        return param_name
    
    def _parse_value(self, value: str, key: str) -> Any:
        """Parse string value to appropriate type."""
        if value.lower() in ("true", "yes", "1"):
            return True
        elif value.lower() in ("false", "no", "0"):
            return False
        
        try:
            # Try to parse as integer
            return int(value)
        except ValueError:
            pass
        
        try:
            # Try to parse as float
            return float(value)
        except ValueError:
            pass
        
        try:
            # Try to parse as JSON
            return json.loads(value)
        except json.JSONDecodeError:
            pass
        
        # Return as string
        return value
    
    def get(self, key: str, default: Optional[T] = None) -> Optional[T]:
        """Get configuration value from Parameter Store."""
        param_name = self._parameter_name(key)
        
        # Check cache first
        with self.cache_lock:
            if param_name in self.cache:
                value = self.cache[param_name]
                self.logger.debug(f"Getting '{key}' from parameter store cache: {value}")
                return cast(T, value)
        
        try:
            # Get from Parameter Store
            response = self.ssm.get_parameter(
                Name=param_name,
                WithDecryption=True
            )
            
            value = response["Parameter"]["Value"]
            parsed_value = self._parse_value(value, key)
            
            # Cache the value
            with self.cache_lock:
                self.cache[param_name] = parsed_value
            
            self.logger.debug(f"Getting '{key}' from parameter store: {parsed_value}")
            return cast(T, parsed_value)
        except self.ssm.exceptions.ParameterNotFound:
            self.logger.debug(f"Parameter '{param_name}' not found in parameter store")
            return default
        except Exception as e:
            self.logger.error(f"Error getting parameter '{param_name}' from parameter store: {str(e)}")
            return default
    
    def set(self, key: str, value: Any) -> None:
        """Set configuration value in Parameter Store."""
        param_name = self._parameter_name(key)
        
        try:
            # Convert value to string
            if isinstance(value, (dict, list)):
                string_value = json.dumps(value)
            else:
                string_value = str(value)
            
            # Check if parameter exists
            try:
                self.ssm.get_parameter(Name=param_name)
                # Parameter exists, update it
                self.ssm.put_parameter(
                    Name=param_name,
                    Value=string_value,
                    Type="SecureString" if key.startswith("secret.") or "password" in key.lower() else "String",
                    Overwrite=True
                )
            except self.ssm.exceptions.ParameterNotFound:
                # Parameter doesn't exist, create it
                self.ssm.put_parameter(
                    Name=param_name,
                    Value=string_value,
                    Type="SecureString" if key.startswith("secret.") or "password" in key.lower() else "String",
                    Overwrite=False
                )
            
            # Update cache
            with self.cache_lock:
                self.cache[param_name] = value
            
            self.logger.debug(f"Setting '{key}' in parameter store: {value}")
        except Exception as e:
            self.logger.error(f"Error setting parameter '{param_name}' in parameter store: {str(e)}")
    
    def exists(self, key: str) -> bool:
        """Check if configuration key exists in Parameter Store."""
        param_name = self._parameter_name(key)
        
        # Check cache first
        with self.cache_lock:
            if param_name in self.cache:
                return True
        
        try:
            self.ssm.get_parameter(Name=param_name)
            return True
        except self.ssm.exceptions.ParameterNotFound:
            return False
        except Exception as e:
            self.logger.error(f"Error checking if parameter '{param_name}' exists in parameter store: {str(e)}")
            return False

class DynamoDBConfigSource(ConfigSource):
    """DynamoDB configuration source for dynamic configuration."""
    
    def __init__(self, table_name: str):
        """
        Initialize DynamoDB configuration source.
        
        Args:
            table_name: DynamoDB table name
        """
        super().__init__("dynamodb", 20)
        self.table_name = table_name
        self.dynamodb = boto3.resource("dynamodb")
        self.table = self.dynamodb.Table(table_name)
        self.cache = {}
        self.cache_lock = threading.Lock()
    
    def get(self, key: str, default: Optional[T] = None) -> Optional[T]:
        """Get configuration value from DynamoDB."""
        # Check cache first
        with self.cache_lock:
            if key in self.cache:
                value = self.cache[key]
                self.logger.debug(f"Getting '{key}' from DynamoDB cache: {value}")
                return cast(T, value)
        
        try:
            # Get from DynamoDB
            response = self.table.get_item(Key={"key": key})
            
            if "Item" not in response:
                return default
            
            item = response["Item"]
            value = item.get("value")
            
            # Parse value if it's a string
            if isinstance(value, str):
                try:
                    value = json.loads(value)
                except json.JSONDecodeError:
                    pass
            
            # Cache the value
            with self.cache_lock:
                self.cache[key] = value
            
            self.logger.debug(f"Getting '{key}' from DynamoDB: {value}")
            return cast(T, value)
        except Exception as e:
            self.logger.error(f"Error getting configuration '{key}' from DynamoDB: {str(e)}")
            return default
    
    def set(self, key: str, value: Any) -> None:
        """Set configuration value in DynamoDB."""
        try:
            # Convert complex types to JSON string
            if isinstance(value, (dict, list)):
                value_to_store = json.dumps(value)
            else:
                value_to_store = value
            
            # Store in DynamoDB
            self.table.put_item(
                Item={
                    "key": key,
                    "value": value_to_store,
                    "updated_at": int(time.time())
                }
            )
            
            # Update cache
            with self.cache_lock:
                self.cache[key] = value
            
            self.logger.debug(f"Setting '{key}' in DynamoDB: {value}")
        except Exception as e:
            self.logger.error(f"Error setting configuration '{key}' in DynamoDB: {str(e)}")
    
    def exists(self, key: str) -> bool:
        """Check if configuration key exists in DynamoDB."""
        # Check cache first
        with self.cache_lock:
            if key in self.cache:
                return True
        
        try:
            response = self.table.get_item(Key={"key": key})
            return "Item" in response
        except Exception as e:
            self.logger.error(f"Error checking if configuration '{key}' exists in DynamoDB: {str(e)}")
            return False

class Config:
    """Configuration manager that aggregates multiple configuration sources."""
    
    def __init__(self):
        """Initialize configuration manager."""
        self.sources: List[ConfigSource] = []
        self.logger = logging.getLogger("config")
        self.definitions: Dict[str, ConfigDefinition] = {}
    
    def add_source(self, source: ConfigSource) -> None:
        """
        Add configuration source.
        
        Args:
            source: Configuration source to add
        """
        self.sources.append(source)
        # Sort sources by priority (higher priority first)
        self.sources.sort(key=lambda s: s.priority, reverse=True)
        self.logger.info(f"Added configuration source: {source}")
    
    def register_definition(self, definition: ConfigDefinition) -> None:
        """
        Register configuration parameter definition.
        
        Args:
            definition: Configuration parameter definition
        """
        self.definitions[definition.name] = definition
        self.logger.debug(f"Registered configuration definition: {definition.name}")
    
    def get(self, key: str, default: Optional[T] = None) -> Optional[T]:
        """
        Get configuration value from the highest priority source that has it.
        
        Args:
            key: Configuration key
            default: Default value if key is not found in any source
            
        Returns:
            Configuration value or default
        """
        # Check each source in order of priority
        for source in self.sources:
            if source.exists(key):
                value = source.get(key, None)
                if value is not None:
                    # Validate value if definition exists
                    if key in self.definitions:
                        try:
                            self._validate_value(key, value)
                        except ValueError as e:
                            self.logger.warning(f"Invalid configuration value for '{key}': {str(e)}")
                            continue
                    
                    self.logger.debug(f"Got '{key}' from {source.name}: {value}")
                    return value
        
        # Use definition default if available
        if key in self.definitions and self.definitions[key].default is not None:
            default_value = self.definitions[key].default
            self.logger.debug(f"Using definition default for '{key}': {default_value}")
            return cast(T, default_value)
        
        # Fall back to provided default
        self.logger.debug(f"Using provided default for '{key}': {default}")
        return default
    
    def set(self, key: str, value: Any, source_name: Optional[str] = None) -> None:
        """
        Set configuration value in the specified source or highest priority writable source.
        
        Args:
            key: Configuration key
            value: Configuration value
            source_name: Name of the source to set the value in, or None for highest priority
        """
        # Validate value if definition exists
        if key in self.definitions:
            self._validate_value(key, value)
        
        if source_name:
            # Find source by name
            for source in self.sources:
                if source.name == source_name:
                    source.set(key, value)
                    self.logger.debug(f"Set '{key}' in {source.name}: {value}")
                    return
            
            raise ValueError(f"Configuration source '{source_name}' not found")
        else:
            # Use highest priority source
            if self.sources:
                source = self.sources[0]
                source.set(key, value)
                self.logger.debug(f"Set '{key}' in {source.name}: {value}")
            else:
                raise ValueError("No configuration sources available")
    
    def _validate_value(self, key: str, value: Any) -> None:
        """
        Validate configuration value against its definition.
        
        Args:
            key: Configuration key
            value: Configuration value to validate
            
        Raises:
            ValueError: If value is invalid
        """
        definition = self.definitions[key]
        
        # Check type
        type_map = {
            ConfigType.STRING: str,
            ConfigType.INTEGER: int,
            ConfigType.FLOAT: (int, float),
            ConfigType.BOOLEAN: bool,
            ConfigType.DICT: dict,
            ConfigType.LIST: list,
            ConfigType.SECRET: str
        }
        
        expected_type = type_map[definition.type]
        if not isinstance(value, expected_type):
            raise ValueError(f"Expected type {expected_type}, got {type(value)}")
        
        # Check numeric constraints
        if definition.type in (ConfigType.INTEGER, ConfigType.FLOAT):
            if definition.min_value is not None and value < definition.min_value:
                raise ValueError(f"Value must be at least {definition.min_value}")
            if definition.max_value is not None and value > definition.max_value:
                raise ValueError(f"Value must be at most {definition.max_value}")
        
        # Check allowed values
        if definition.allowed_values is not None and value not in definition.allowed_values:
            raise ValueError(f"Value must be one of: {', '.join(map(str, definition.allowed_values))}")
        
        # Check string pattern
        if definition.type == ConfigType.STRING and definition.pattern:
            import re
            if not re.match(definition.pattern, value):
                raise ValueError(f"Value must match pattern: {definition.pattern}")

@lru_cache(maxsize=1)
def get_config() -> Config:
    """
    Get configuration singleton instance.
    
    Returns:
        Configuration manager instance
    """
    config = Config()
    
    # Add configuration sources
    config.add_source(DefaultConfigSource({
        # Default values
        "logging.level": "INFO",
        "ai.default_model": "claude-3-sonnet-20240229",
        "database.pool_size": 10,
        "processing.batch_size": 10,
        "api.timeout": 30
    }))
    
    # Add file configuration if available
    config_file = os.environ.get("CONFIG_FILE")
    if config_file:
        config.add_source(FileConfigSource(config_file))
    
    # Add environment configuration
    config.add_source(EnvironmentConfigSource("AIPROC_"))
    
    # Add Parameter Store configuration if in AWS environment
    if "AWS_REGION" in os.environ:
        env = os.environ.get("APP_ENV", "dev")
        config.add_source(ParameterStoreConfigSource(f"/ai-processors/{env}/"))
    
    # Add DynamoDB configuration if table name is available
    dynamodb_table = os.environ.get("CONFIG_DYNAMODB_TABLE")
    if dynamodb_table:
        config.add_source(DynamoDBConfigSource(dynamodb_table))
    
    # Register configuration definitions
    config.register_definition(ConfigDefinition(
        name="logging.level",
        description="Logging level",
        type=ConfigType.STRING,
        default="INFO",
        required=True,
        allowed_values=["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"]
    ))
    
    config.register_definition(ConfigDefinition(
        name="ai.default_model",
        description="Default AI model to use",
        type=ConfigType.STRING,
        default="claude-3-sonnet-20240229",
        required=True
    ))
    
    config.register_definition(ConfigDefinition(
        name="database.pool_size",
        description="Database connection pool size",
        type=ConfigType.INTEGER,
        default=10,
        required=True,
        min_value=1,
        max_value=100
    ))
    
    config.register_definition(ConfigDefinition(
        name="processing.batch_size",
        description="Document processing batch size",
        type=ConfigType.INTEGER,
        default=10,
        required=True,
        min_value=1,
        max_value=100
    ))
    
    config.register_definition(ConfigDefinition(
        name="api.timeout",
        description="API request timeout in seconds",
        type=ConfigType.INTEGER,
        default=30,
        required=True,
        min_value=1,
        max_value=300
    ))
    
    return config
```

## Environment Variables

The following environment variables are used to configure the system:

| Variable | Description | Default | Required |
|----------|-------------|---------|----------|
| `AIPROC_LOGGING_LEVEL` | Logging level | INFO | No |
| `AIPROC_AI_DEFAULT_MODEL` | Default AI model to use | claude-3-sonnet-20240229 | No |
| `AIPROC_AI_ANTHROPIC_API_KEY` | Anthropic API key | N/A | Yes in production |
| `AIPROC_AI_OPENAI_API_KEY` | OpenAI API key | N/A | No |
| `AIPROC_STORAGE_S3_BUCKET` | S3 bucket for document storage | N/A | Yes in production |
| `AIPROC_DATABASE_DYNAMODB_TABLE_PREFIX` | DynamoDB table prefix | ai-processors | No |
| `AIPROC_DATABASE_POOL_SIZE` | Database connection pool size | 10 | No |
| `AIPROC_PROCESSING_BATCH_SIZE` | Document processing batch size | 10 | No |
| `AIPROC_API_TIMEOUT` | API request timeout in seconds | 30 | No |
| `CONFIG_FILE` | Path to configuration file | N/A | No |
| `CONFIG_DYNAMODB_TABLE` | DynamoDB table for dynamic configuration | N/A | No |
| `APP_ENV` | Environment name (dev, test, staging, prod) | dev | No |

## AWS Parameter Store

Configuration values are stored in AWS Parameter Store with the following path structure:

```
/ai-processors/{environment}/{key}
```

Example:

```
/ai-processors/prod/ai/anthropic/api_key
/ai-processors/prod/database/dynamodb/table_prefix
/ai-processors/prod/processing/batch_size
```

## Configuration Schema

The system uses configuration definitions to validate configuration values:

```python
from config import Config, ConfigDefinition, ConfigType, get_config

# Get configuration singleton
config = get_config()

# Register additional configuration definition
config.register_definition(ConfigDefinition(
    name="ai.anthropic.max_tokens",
    description="Maximum tokens for Anthropic API requests",
    type=ConfigType.INTEGER,
    default=2000,
    required=True,
    min_value=1,
    max_value=10000
))

# Access configuration values
logging_level = config.get("logging.level")
default_model = config.get("ai.default_model")
max_tokens = config.get("ai.anthropic.max_tokens")
```

## Dynamic Configuration

Some configuration values can be updated at runtime without service restarts:

```python
from config import get_config

# Get configuration singleton
config = get_config()

# Update configuration value in DynamoDB
config.set("processing.batch_size", 20, source_name="dynamodb")

# Check if configuration change has been applied
batch_size = config.get("processing.batch_size")
print(f"Batch size: {batch_size}")
```

## Environment-Specific Configuration

Configuration values can be different for each environment:

### Development Environment

```yaml
# config.dev.yaml
logging:
  level: DEBUG

ai:
  default_model: claude-3-haiku-20240307
  anthropic:
    api_key: ${ANTHROPIC_API_KEY}
    max_tokens: 4000

processing:
  batch_size: 5
```

### Production Environment

```yaml
# config.prod.yaml
logging:
  level: INFO

ai:
  default_model: claude-3-opus-20240229
  anthropic:
    max_tokens: 8000

processing:
  batch_size: 20
```

## Client-Specific Configuration

The system supports client-specific configuration overrides:

```python
from typing import Dict, Any
from config import get_config

def get_client_config(client_id: str) -> Dict[str, Any]:
    """
    Get client-specific configuration.
    
    Args:
        client_id: Client ID
        
    Returns:
        Client-specific configuration
    """
    config = get_config()
    
    # Get base configuration
    base_config = {
        "ai.default_model": config.get("ai.default_model"),
        "processing.batch_size": config.get("processing.batch_size"),
        "extraction.confidence_threshold": config.get("extraction.confidence_threshold", 0.7)
    }
    
    # Get client-specific overrides
    client_config = config.get(f"clients.{client_id}", {})
    
    # Merge configurations
    for key, value in client_config.items():
        if value is not None:
            base_config[key] = value
    
    return base_config
```

## Secrets Management

Sensitive configuration values like API keys are stored securely:

```python
from config import get_config

# Get configuration singleton
config = get_config()

# Get API key securely
anthropic_api_key = config.get("secret.ai.anthropic.api_key")
openai_api_key = config.get("secret.ai.openai.api_key")
```

When using AWS Parameter Store, secrets are stored as `SecureString` parameters with KMS encryption.

## Configuration Validation

The system validates configuration at startup to ensure all required values are present and valid:

```python
from config import get_config, ConfigDefinition, ConfigType

def validate_config() -> bool:
    """
    Validate configuration at startup.
    
    Returns:
        True if configuration is valid, False otherwise
    """
    config = get_config()
    
    # Check all required configurations
    required_configs = [
        # AI configurations
        "ai.default_model",
        "ai.anthropic.api_key",
        
        # Storage configurations
        "storage.s3.bucket",
        
        # Database configurations
        "database.dynamodb.table_prefix",
        
        # Processing configurations
        "processing.batch_size"
    ]
    
    # Validate each configuration
    valid = True
    for key in required_configs:
        value = config.get(key)
        if value is None:
            print(f"Missing required configuration: {key}")
            valid = False
    
    return valid

# Validate configuration at startup
if not validate_config():
    raise RuntimeError("Invalid configuration")
```

## Best Practices

1. **Environment Variables**:
   - Use prefixed environment variables for configuration
   - Document all environment variables
   - Provide sensible defaults where possible

2. **Secrets**:
   - Never hard-code secrets in code
   - Use AWS Parameter Store or AWS Secrets Manager for secrets
   - Rotate secrets regularly

3. **Validation**:
   - Validate all configuration values at startup
   - Provide clear error messages for invalid configurations
   - Fail fast if required configuration is missing

4. **Documentation**:
   - Document all configuration parameters
   - Include examples for different environments
   - Clearly mark required vs. optional configuration

5. **Testing**:
   - Include configuration testing in integration tests
   - Test with different configuration values
   - Verify configuration validation works correctly

## References

1. [AWS Parameter Store Documentation](https://docs.aws.amazon.com/systems-manager/latest/userguide/systems-manager-parameter-store.html)
2. [AWS Lambda Environment Variables](https://docs.aws.amazon.com/lambda/latest/dg/configuration-envvars.html)
3. [12-Factor App: Config](https://12factor.net/config)
4. [Python Configuration Best Practices](https://martin-thoma.com/configuration-files-in-python/)
5. [Pydantic Settings Management](https://pydantic-docs.helpmanual.io/usage/settings/)