# Data Access

**Version**: 1.0.0

## Overview

This document describes the data access layer within the AI Processors system. The data access layer provides a consistent interface for interacting with various data stores, including DynamoDB, S3, and other AWS services. This abstraction allows for clean separation of concerns and makes testing and maintenance easier.

## Key Principles

1. **Repository Pattern**: Use repositories to encapsulate data access logic
2. **Separation of Concerns**: Keep data access logic separate from business logic
3. **Abstraction**: Hide the details of the underlying data store implementation
4. **Consistency**: Provide consistent interfaces for similar operations
5. **Error Handling**: Implement robust error handling for data access operations
6. **Performance**: Optimize data access patterns for performance
7. **Versioning**: Support versioning of data models and migrations

## Data Stores

The AI Processors system uses the following primary data stores:

### DynamoDB

Used for structured metadata, processing records, and relationship tracking:

- Processing jobs
- Extraction results
- Document metadata
- User preferences
- Configuration settings

### S3

Used for large object storage:

- Original documents
- Processed documents
- Generated reports
- Model artifacts
- Binary data

### Parameter Store

Used for configuration and secrets:

- API keys
- Connection strings
- Feature flags
- Environment-specific settings

## Repository Pattern Implementation

All data access is implemented using the repository pattern, which provides a clean abstraction over the underlying data store:

```python
from abc import ABC, abstractmethod
from typing import Dict, List, Optional, Any, TypeVar, Generic
import logging

T = TypeVar('T')

class Repository(Generic[T], ABC):
    """Base class for all repositories."""
    
    def __init__(self):
        """Initialize repository with logging setup."""
        self.logger = logging.getLogger(f"{self.__class__.__name__}")
    
    @abstractmethod
    async def get(self, id: str) -> Optional[T]:
        """
        Retrieve an item by ID.
        
        Args:
            id: The unique identifier of the item
            
        Returns:
            The item if found, None otherwise
        """
        pass
    
    @abstractmethod
    async def list(self, filter_params: Optional[Dict[str, Any]] = None) -> List[T]:
        """
        List items with optional filtering.
        
        Args:
            filter_params: Optional parameters to filter results
            
        Returns:
            List of items matching the filter criteria
        """
        pass
    
    @abstractmethod
    async def create(self, item: T) -> T:
        """
        Create a new item.
        
        Args:
            item: The item to create
            
        Returns:
            The created item with any generated fields
        """
        pass
    
    @abstractmethod
    async def update(self, id: str, item: T) -> T:
        """
        Update an existing item.
        
        Args:
            id: The unique identifier of the item
            item: The updated item data
            
        Returns:
            The updated item
        """
        pass
    
    @abstractmethod
    async def delete(self, id: str) -> bool:
        """
        Delete an item by ID.
        
        Args:
            id: The unique identifier of the item
            
        Returns:
            True if successfully deleted, False otherwise
        """
        pass
```

### DynamoDB Repository Implementation

```python
import boto3
from botocore.exceptions import ClientError
from dataclasses import asdict
from typing import Dict, List, Optional, Any, TypeVar, Generic, Type
import json
import logging
import os
from decimal import Decimal

from .base import Repository
from ..models.base import BaseModel
from ..exceptions import RepositoryError, ItemNotFoundError

T = TypeVar('T', bound=BaseModel)

class DynamoDBRepository(Repository[T], Generic[T]):
    """Repository implementation for DynamoDB."""
    
    def __init__(self, table_name: str, model_class: Type[T]):
        """
        Initialize DynamoDB repository.
        
        Args:
            table_name: Name of the DynamoDB table
            model_class: Class of the model this repository manages
        """
        super().__init__()
        self.table_name = table_name
        self.model_class = model_class
        self.dynamodb = boto3.resource('dynamodb')
        self.table = self.dynamodb.Table(table_name)
        self.logger = logging.getLogger(f"dynamodb_repo.{table_name}")
    
    def _convert_to_dynamodb(self, item: Dict[str, Any]) -> Dict[str, Any]:
        """Convert Python types to DynamoDB-compatible types."""
        if isinstance(item, dict):
            return {k: self._convert_to_dynamodb(v) for k, v in item.items()}
        elif isinstance(item, list):
            return [self._convert_to_dynamodb(i) for i in item]
        elif isinstance(item, float):
            return Decimal(str(item))
        else:
            return item
    
    def _convert_from_dynamodb(self, item: Dict[str, Any]) -> Dict[str, Any]:
        """Convert DynamoDB types to Python types."""
        if isinstance(item, dict):
            return {k: self._convert_from_dynamodb(v) for k, v in item.items()}
        elif isinstance(item, list):
            return [self._convert_from_dynamodb(i) for i in item]
        elif isinstance(item, Decimal):
            return float(item)
        else:
            return item
    
    async def get(self, id: str) -> Optional[T]:
        """Get an item by ID from DynamoDB."""
        try:
            response = self.table.get_item(Key={'id': id})
            
            if 'Item' not in response:
                return None
                
            item_dict = self._convert_from_dynamodb(response['Item'])
            return self.model_class(**item_dict)
        except ClientError as e:
            self.logger.error(f"Error getting item {id}: {e}")
            raise RepositoryError(f"Failed to get item: {str(e)}")
    
    async def list(self, filter_params: Optional[Dict[str, Any]] = None) -> List[T]:
        """List items with optional filtering."""
        try:
            if not filter_params:
                # Scan entire table
                response = self.table.scan()
                items = response['Items']
                
                # Handle pagination
                while 'LastEvaluatedKey' in response:
                    response = self.table.scan(ExclusiveStartKey=response['LastEvaluatedKey'])
                    items.extend(response['Items'])
            else:
                # Build filter expression
                filter_expression = " AND ".join([f"{k} = :{k}" for k in filter_params.keys()])
                expression_attr_values = {f":{k}": self._convert_to_dynamodb(v) for k, v in filter_params.items()}
                
                # Query with filter
                response = self.table.scan(
                    FilterExpression=filter_expression,
                    ExpressionAttributeValues=expression_attr_values
                )
                items = response['Items']
                
                # Handle pagination
                while 'LastEvaluatedKey' in response:
                    response = self.table.scan(
                        FilterExpression=filter_expression,
                        ExpressionAttributeValues=expression_attr_values,
                        ExclusiveStartKey=response['LastEvaluatedKey']
                    )
                    items.extend(response['Items'])
            
            # Convert items to model instances
            return [self.model_class(**self._convert_from_dynamodb(item)) for item in items]
        except ClientError as e:
            self.logger.error(f"Error listing items: {e}")
            raise RepositoryError(f"Failed to list items: {str(e)}")
    
    async def create(self, item: T) -> T:
        """Create a new item in DynamoDB."""
        try:
            item_dict = asdict(item)
            dynamo_item = self._convert_to_dynamodb(item_dict)
            
            self.table.put_item(
                Item=dynamo_item,
                ConditionExpression="attribute_not_exists(id)"
            )
            
            return item
        except ClientError as e:
            if e.response['Error']['Code'] == 'ConditionalCheckFailedException':
                self.logger.error(f"Item with ID {item.id} already exists")
                raise RepositoryError(f"Item with ID {item.id} already exists")
            else:
                self.logger.error(f"Error creating item: {e}")
                raise RepositoryError(f"Failed to create item: {str(e)}")
    
    async def update(self, id: str, item: T) -> T:
        """Update an existing item in DynamoDB."""
        try:
            # Ensure the item exists
            existing_item = await self.get(id)
            if not existing_item:
                raise ItemNotFoundError(f"Item with ID {id} not found")
            
            # Prepare update
            item_dict = asdict(item)
            dynamo_item = self._convert_to_dynamodb(item_dict)
            
            # Update item
            self.table.put_item(Item=dynamo_item)
            
            return item
        except ItemNotFoundError:
            raise
        except ClientError as e:
            self.logger.error(f"Error updating item {id}: {e}")
            raise RepositoryError(f"Failed to update item: {str(e)}")
    
    async def delete(self, id: str) -> bool:
        """Delete an item from DynamoDB."""
        try:
            # Ensure the item exists
            existing_item = await self.get(id)
            if not existing_item:
                return False
            
            # Delete the item
            self.table.delete_item(Key={'id': id})
            
            return True
        except ClientError as e:
            self.logger.error(f"Error deleting item {id}: {e}")
            raise RepositoryError(f"Failed to delete item: {str(e)}")
```

### S3 Repository Implementation

```python
import boto3
import json
from botocore.exceptions import ClientError
from typing import Dict, List, Optional, Any, BinaryIO, Union, Type, TypeVar, Generic
import io
import logging
import os
from datetime import datetime, timedelta

from .base import Repository
from ..models.base import BaseModel
from ..exceptions import RepositoryError, ItemNotFoundError

T = TypeVar('T', bound=BaseModel)

class S3Repository(Repository[T], Generic[T]):
    """Repository implementation for S3 object storage."""
    
    def __init__(self, bucket_name: str, prefix: str, model_class: Type[T]):
        """
        Initialize S3 repository.
        
        Args:
            bucket_name: Name of the S3 bucket
            prefix: Prefix for all objects (folder path)
            model_class: Class of the model this repository manages
        """
        super().__init__()
        self.bucket_name = bucket_name
        self.prefix = prefix.rstrip('/') + '/'
        self.model_class = model_class
        self.s3 = boto3.client('s3')
        self.logger = logging.getLogger(f"s3_repo.{bucket_name}.{prefix}")
    
    def _get_object_key(self, id: str) -> str:
        """Generate the full S3 object key for an ID."""
        return f"{self.prefix}{id}"
    
    async def get(self, id: str) -> Optional[T]:
        """Get an object by ID from S3."""
        try:
            key = self._get_object_key(id)
            response = self.s3.get_object(Bucket=self.bucket_name, Key=key)
            
            if 'Body' not in response:
                return None
                
            # Deserialize object
            content = response['Body'].read().decode('utf-8')
            item_dict = json.loads(content)
            
            return self.model_class(**item_dict)
        except ClientError as e:
            if e.response['Error']['Code'] == 'NoSuchKey':
                return None
            self.logger.error(f"Error getting object {id}: {e}")
            raise RepositoryError(f"Failed to get object: {str(e)}")
    
    async def list(self, filter_params: Optional[Dict[str, Any]] = None) -> List[T]:
        """List objects with optional filtering."""
        try:
            # Get all objects with the specified prefix
            response = self.s3.list_objects_v2(
                Bucket=self.bucket_name,
                Prefix=self.prefix
            )
            
            if 'Contents' not in response:
                return []
                
            objects = []
            for obj in response['Contents']:
                # Get and deserialize each object
                try:
                    item = await self.get(os.path.basename(obj['Key']))
                    if item:
                        # Apply filters if provided
                        if filter_params:
                            match = True
                            for key, value in filter_params.items():
                                if getattr(item, key, None) != value:
                                    match = False
                                    break
                            if match:
                                objects.append(item)
                        else:
                            objects.append(item)
                except Exception as item_error:
                    self.logger.error(f"Error processing object {obj['Key']}: {item_error}")
            
            return objects
        except ClientError as e:
            self.logger.error(f"Error listing objects: {e}")
            raise RepositoryError(f"Failed to list objects: {str(e)}")
    
    async def create(self, item: T) -> T:
        """Create a new object in S3."""
        try:
            key = self._get_object_key(item.id)
            
            # Check if object already exists
            try:
                self.s3.head_object(Bucket=self.bucket_name, Key=key)
                # Object exists
                raise RepositoryError(f"Object with ID {item.id} already exists")
            except ClientError as e:
                if e.response['Error']['Code'] != '404':
                    # Error other than not found
                    raise RepositoryError(f"Error checking if object exists: {str(e)}")
            
            # Serialize object
            item_json = json.dumps(item.to_dict())
            
            # Upload to S3
            self.s3.put_object(
                Bucket=self.bucket_name,
                Key=key,
                Body=item_json,
                ContentType='application/json'
            )
            
            return item
        except ClientError as e:
            self.logger.error(f"Error creating object: {e}")
            raise RepositoryError(f"Failed to create object: {str(e)}")
    
    async def update(self, id: str, item: T) -> T:
        """Update an existing object in S3."""
        try:
            key = self._get_object_key(id)
            
            # Check if object exists
            try:
                self.s3.head_object(Bucket=self.bucket_name, Key=key)
            except ClientError as e:
                if e.response['Error']['Code'] == '404':
                    raise ItemNotFoundError(f"Object with ID {id} not found")
                else:
                    raise RepositoryError(f"Error checking if object exists: {str(e)}")
            
            # Serialize object
            item_json = json.dumps(item.to_dict())
            
            # Upload to S3
            self.s3.put_object(
                Bucket=self.bucket_name,
                Key=key,
                Body=item_json,
                ContentType='application/json'
            )
            
            return item
        except ItemNotFoundError:
            raise
        except ClientError as e:
            self.logger.error(f"Error updating object {id}: {e}")
            raise RepositoryError(f"Failed to update object: {str(e)}")
    
    async def delete(self, id: str) -> bool:
        """Delete an object from S3."""
        try:
            key = self._get_object_key(id)
            
            # Check if object exists
            try:
                self.s3.head_object(Bucket=self.bucket_name, Key=key)
            except ClientError as e:
                if e.response['Error']['Code'] == '404':
                    return False
                else:
                    raise RepositoryError(f"Error checking if object exists: {str(e)}")
            
            # Delete the object
            self.s3.delete_object(Bucket=self.bucket_name, Key=key)
            
            return True
        except ClientError as e:
            self.logger.error(f"Error deleting object {id}: {e}")
            raise RepositoryError(f"Failed to delete object: {str(e)}")
    
    async def upload_binary(self, id: str, content: Union[bytes, BinaryIO], content_type: str = 'application/octet-stream') -> str:
        """
        Upload binary content to S3.
        
        Args:
            id: Unique identifier for the object
            content: Binary content as bytes or file-like object
            content_type: MIME type of the content
            
        Returns:
            The S3 URI of the uploaded object
        """
        try:
            key = self._get_object_key(id)
            
            # Upload to S3
            self.s3.put_object(
                Bucket=self.bucket_name,
                Key=key,
                Body=content,
                ContentType=content_type
            )
            
            return f"s3://{self.bucket_name}/{key}"
        except ClientError as e:
            self.logger.error(f"Error uploading binary {id}: {e}")
            raise RepositoryError(f"Failed to upload binary: {str(e)}")
    
    async def download_binary(self, id: str) -> bytes:
        """
        Download binary content from S3.
        
        Args:
            id: Unique identifier for the object
            
        Returns:
            The binary content as bytes
        """
        try:
            key = self._get_object_key(id)
            
            # Download from S3
            response = self.s3.get_object(Bucket=self.bucket_name, Key=key)
            
            if 'Body' not in response:
                raise ItemNotFoundError(f"Object with ID {id} not found or is empty")
                
            # Read content
            content = response['Body'].read()
            
            return content
        except ClientError as e:
            if e.response['Error']['Code'] == 'NoSuchKey':
                raise ItemNotFoundError(f"Object with ID {id} not found")
            self.logger.error(f"Error downloading binary {id}: {e}")
            raise RepositoryError(f"Failed to download binary: {str(e)}")
    
    async def generate_presigned_url(self, id: str, expires_in: int = 3600, operation: str = 'get_object') -> str:
        """
        Generate a presigned URL for an S3 object.
        
        Args:
            id: Unique identifier for the object
            expires_in: Expiration time in seconds
            operation: S3 operation ('get_object' or 'put_object')
            
        Returns:
            Presigned URL for the operation
        """
        try:
            key = self._get_object_key(id)
            
            url = self.s3.generate_presigned_url(
                ClientMethod=operation,
                Params={
                    'Bucket': self.bucket_name,
                    'Key': key
                },
                ExpiresIn=expires_in
            )
            
            return url
        except ClientError as e:
            self.logger.error(f"Error generating presigned URL for {id}: {e}")
            raise RepositoryError(f"Failed to generate presigned URL: {str(e)}")
```

## Database Access Patterns

### Single-Table Design for DynamoDB

The system uses a single-table design pattern for DynamoDB to improve performance and reduce costs:

```python
from enum import Enum
from typing import Dict, Any
import uuid
from dataclasses import dataclass, field

class EntityType(Enum):
    PROCESSING_JOB = "processing_job"
    DOCUMENT = "document"
    USER_PREFERENCE = "user_preference"
    EXTRACTION_RESULT = "extraction_result"
    CONFIG = "config"

@dataclass
class BaseEntity:
    """Base class for all entities stored in DynamoDB."""
    id: str = field(default_factory=lambda: str(uuid.uuid4()))
    entity_type: str = field(default="unknown")
    
    # GSI fields
    gsi1_pk: str = None
    gsi1_sk: str = None
    gsi2_pk: str = None
    gsi2_sk: str = None
    
    @classmethod
    def create_pk(cls, entity_type: EntityType, id: str) -> str:
        """Create a partition key."""
        return f"{entity_type.value}#{id}"
    
    @classmethod
    def create_sk(cls, sort_key: str) -> str:
        """Create a sort key."""
        return sort_key

@dataclass
class ProcessingJob(BaseEntity):
    """Processing job entity."""
    job_type: str = None
    status: str = None
    created_at: str = None
    updated_at: str = None
    client_id: str = None
    document_ids: list = field(default_factory=list)
    
    def __post_init__(self):
        self.entity_type = EntityType.PROCESSING_JOB.value
        self.gsi1_pk = f"CLIENT#{self.client_id}" if self.client_id else None
        self.gsi1_sk = f"JOB#{self.created_at}#{self.id}" if self.created_at else None
        self.gsi2_pk = f"STATUS#{self.status}" if self.status else None
        self.gsi2_sk = f"JOB#{self.updated_at}#{self.id}" if self.updated_at else None
```

### Access Patterns Examples

```python
# Example: Retrieve all processing jobs for a client
async def get_client_jobs(client_id: str) -> List[ProcessingJob]:
    """Get all processing jobs for a client."""
    try:
        response = table.query(
            IndexName="GSI1",
            KeyConditionExpression="gsi1_pk = :pk",
            ExpressionAttributeValues={":pk": f"CLIENT#{client_id}"}
        )
        
        jobs = []
        for item in response.get('Items', []):
            job = ProcessingJob(**item)
            jobs.append(job)
            
        return jobs
    except ClientError as e:
        logger.error(f"Error getting client jobs: {e}")
        raise RepositoryError(f"Failed to get client jobs: {str(e)}")

# Example: Get all pending jobs
async def get_pending_jobs() -> List[ProcessingJob]:
    """Get all pending processing jobs."""
    try:
        response = table.query(
            IndexName="GSI2",
            KeyConditionExpression="gsi2_pk = :pk",
            ExpressionAttributeValues={":pk": "STATUS#pending"}
        )
        
        jobs = []
        for item in response.get('Items', []):
            job = ProcessingJob(**item)
            jobs.append(job)
            
        return jobs
    except ClientError as e:
        logger.error(f"Error getting pending jobs: {e}")
        raise RepositoryError(f"Failed to get pending jobs: {str(e)}")
```

## Transaction Support

For operations that require atomicity, DynamoDB transactions are supported:

```python
async def create_job_with_documents(job: ProcessingJob, documents: List[Document]) -> ProcessingJob:
    """Create a job and its associated documents in a transaction."""
    try:
        # Prepare transaction items
        transaction_items = []
        
        # Job item
        job_item = {
            'Put': {
                'TableName': table_name,
                'Item': job.to_dynamodb_dict(),
                'ConditionExpression': 'attribute_not_exists(id)'
            }
        }
        transaction_items.append(job_item)
        
        # Document items
        for document in documents:
            document.job_id = job.id
            document_item = {
                'Put': {
                    'TableName': table_name,
                    'Item': document.to_dynamodb_dict(),
                    'ConditionExpression': 'attribute_not_exists(id)'
                }
            }
            transaction_items.append(document_item)
        
        # Execute transaction
        dynamodb_client.transact_write_items(TransactItems=transaction_items)
        
        return job
    except ClientError as e:
        logger.error(f"Transaction failed: {e}")
        raise RepositoryError(f"Failed to create job with documents: {str(e)}")
```

## Parameter Store Access

For configuration and secrets, the system uses AWS Parameter Store:

```python
import boto3
import json
from typing import Dict, Any, Optional
import logging

class ParameterStoreClient:
    """Client for accessing AWS Parameter Store."""
    
    def __init__(self, prefix: str = "/ai-processors"):
        """
        Initialize Parameter Store client.
        
        Args:
            prefix: Parameter name prefix for all parameters
        """
        self.ssm = boto3.client('ssm')
        self.prefix = prefix
        self.logger = logging.getLogger("parameter_store")
        self._cache = {}
    
    def _get_full_name(self, name: str) -> str:
        """Get the full parameter name with prefix."""
        return f"{self.prefix}/{name}"
    
    def get_parameter(self, name: str, use_cache: bool = True) -> str:
        """
        Get a parameter value.
        
        Args:
            name: Parameter name without prefix
            use_cache: Whether to use the cache
            
        Returns:
            Parameter value as string
        """
        full_name = self._get_full_name(name)
        
        # Check cache first
        if use_cache and full_name in self._cache:
            return self._cache[full_name]
        
        try:
            response = self.ssm.get_parameter(
                Name=full_name,
                WithDecryption=True
            )
            
            value = response['Parameter']['Value']
            
            # Cache the value
            self._cache[full_name] = value
            
            return value
        except self.ssm.exceptions.ParameterNotFound:
            self.logger.error(f"Parameter {full_name} not found")
            raise ValueError(f"Parameter {name} not found")
        except Exception as e:
            self.logger.error(f"Error getting parameter {full_name}: {e}")
            raise
    
    def get_parameters_by_path(self, path: str, recursive: bool = True, use_cache: bool = True) -> Dict[str, str]:
        """
        Get all parameters under a path.
        
        Args:
            path: Path without prefix
            recursive: Whether to get parameters recursively
            use_cache: Whether to use the cache
            
        Returns:
            Dictionary of parameter names (without prefix) to values
        """
        full_path = self._get_full_name(path)
        
        # Check if we have this path cached
        cache_key = f"PATH:{full_path}:{recursive}"
        if use_cache and cache_key in self._cache:
            return self._cache[cache_key]
        
        try:
            parameters = {}
            paginator = self.ssm.get_paginator('get_parameters_by_path')
            
            for page in paginator.paginate(
                Path=full_path,
                Recursive=recursive,
                WithDecryption=True
            ):
                for param in page['Parameters']:
                    # Remove the prefix from the name
                    name = param['Name']
                    if name.startswith(self.prefix):
                        name = name[len(self.prefix)+1:]  # +1 for the slash
                    
                    parameters[name] = param['Value']
                    
                    # Cache individual parameters as well
                    self._cache[param['Name']] = param['Value']
            
            # Cache the entire result
            self._cache[cache_key] = parameters
            
            return parameters
        except Exception as e:
            self.logger.error(f"Error getting parameters by path {full_path}: {e}")
            raise
    
    def get_json_parameter(self, name: str, use_cache: bool = True) -> Dict[str, Any]:
        """
        Get a parameter value as JSON.
        
        Args:
            name: Parameter name without prefix
            use_cache: Whether to use the cache
            
        Returns:
            Parameter value parsed as JSON
        """
        value = self.get_parameter(name, use_cache)
        
        try:
            return json.loads(value)
        except json.JSONDecodeError:
            self.logger.error(f"Parameter {name} is not valid JSON")
            raise ValueError(f"Parameter {name} is not valid JSON")
    
    def clear_cache(self):
        """Clear the parameter cache."""
        self._cache = {}
```

## Unit Testing

The repository layer includes comprehensive testing to ensure data access operations are reliable:

```python
import pytest
import boto3
from moto import mock_dynamodb, mock_s3
from ..repositories.dynamodb_repository import DynamoDBRepository
from ..repositories.s3_repository import S3Repository
from ..models.processing_job import ProcessingJob

@pytest.fixture
def mock_dynamodb_table():
    """Create a mock DynamoDB table for testing."""
    with mock_dynamodb():
        # Create mock DynamoDB resource
        dynamodb = boto3.resource('dynamodb')
        
        # Create table
        table = dynamodb.create_table(
            TableName='test-jobs',
            KeySchema=[{'AttributeName': 'id', 'KeyType': 'HASH'}],
            AttributeDefinitions=[{'AttributeName': 'id', 'AttributeType': 'S'}],
            ProvisionedThroughput={'ReadCapacityUnits': 5, 'WriteCapacityUnits': 5}
        )
        
        yield table

@pytest.fixture
def mock_s3_bucket():
    """Create a mock S3 bucket for testing."""
    with mock_s3():
        # Create mock S3 resource
        s3 = boto3.resource('s3')
        
        # Create bucket
        bucket = s3.create_bucket(Bucket='test-bucket')
        
        yield bucket

@pytest.fixture
def dynamodb_repo(mock_dynamodb_table):
    """Create a DynamoDB repository for testing."""
    return DynamoDBRepository('test-jobs', ProcessingJob)

@pytest.fixture
def s3_repo(mock_s3_bucket):
    """Create an S3 repository for testing."""
    return S3Repository('test-bucket', 'jobs', ProcessingJob)

@pytest.mark.asyncio
async def test_dynamodb_repo_create_and_get(dynamodb_repo):
    """Test creating and retrieving an item from DynamoDB."""
    # Create a test job
    job = ProcessingJob(
        id="test-job-1",
        job_type="document-processing",
        status="pending",
        created_at="2023-01-01T12:00:00Z",
        client_id="test-client"
    )
    
    # Create in repository
    created_job = await dynamodb_repo.create(job)
    assert created_job.id == job.id
    
    # Get from repository
    retrieved_job = await dynamodb_repo.get("test-job-1")
    assert retrieved_job is not None
    assert retrieved_job.id == job.id
    assert retrieved_job.job_type == job.job_type
    assert retrieved_job.status == job.status

@pytest.mark.asyncio
async def test_s3_repo_binary_upload_and_download(s3_repo):
    """Test uploading and downloading binary content from S3."""
    # Test content
    content = b"Test binary content"
    
    # Upload
    location = await s3_repo.upload_binary("test-binary", content, "text/plain")
    assert location == "s3://test-bucket/jobs/test-binary"
    
    # Download
    retrieved_content = await s3_repo.download_binary("test-binary")
    assert retrieved_content == content
```

## Best Practices

1. **Error Handling**:
   - Use specific exception types for different error cases
   - Provide meaningful error messages
   - Log errors with context for debugging
   - Implement retry logic for transient failures

2. **Performance Optimization**:
   - Use DynamoDB's single-table design for efficient access patterns
   - Implement caching for frequently accessed data
   - Use pagination for large result sets
   - Optimize batch operations where possible

3. **Security**:
   - Don't hard-code credentials or connection strings
   - Use AWS IAM roles and policies with least privilege
   - Encrypt sensitive data at rest and in transit
   - Implement access control at the repository level

4. **Testing**:
   - Write unit tests for all repository methods
   - Use mocking frameworks for AWS services
   - Include edge cases and error scenarios in tests
   - Implement integration tests with real AWS services (in CI/CD)

## References

1. [AWS DynamoDB Developer Guide](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Introduction.html)
2. [AWS S3 Developer Guide](https://docs.aws.amazon.com/AmazonS3/latest/dev/Welcome.html)
3. [AWS Parameter Store](https://docs.aws.amazon.com/systems-manager/latest/userguide/systems-manager-parameter-store.html)
4. [The Data Access Object (DAO) Pattern](https://www.baeldung.com/java-dao-pattern)
5. [Repository Pattern](https://martinfowler.com/eaaCatalog/repository.html)
6. [Python Type Hints](https://docs.python.org/3/library/typing.html)
7. [Python boto3 Documentation](https://boto3.amazonaws.com/v1/documentation/api/latest/index.html)