"""DynamoDB service for job record management.

Provides high-level DynamoDB operations for tracking job status and results.
"""

import boto3
from typing import Optional, Dict, Any
from src.shared.models import JobRecord, JobStatus, LLMTokenUsage


class DynamoDBService:
    """Service for DynamoDB job record operations."""

    def __init__(self, table_name: str, endpoint_url: Optional[str] = None):
        """Initialize DynamoDB service.

        Args:
            table_name: DynamoDB table name.
            endpoint_url: Optional endpoint URL (for LocalStack).
        """
        self.dynamodb = boto3.resource('dynamodb', endpoint_url=endpoint_url)
        self.table = self.dynamodb.Table(table_name)

    def create_job(self, job_record: JobRecord) -> None:
        """Create a new job record in DynamoDB.

        Args:
            job_record: JobRecord model to persist.
        """
        item = job_record.model_dump(by_alias=True, exclude_none=True)
        self.table.put_item(Item=item)

    def get_job(self, job_id: str) -> Optional[JobRecord]:
        """Retrieve a job record by ID.

        Args:
            job_id: Job identifier.

        Returns:
            JobRecord if found, None otherwise.
        """
        response = self.table.get_item(Key={'jobId': job_id})

        if 'Item' not in response:
            return None

        item = response['Item']

        # Convert DynamoDB item to JobRecord
        # Handle nested llmTokenUsage if present
        if 'llmTokenUsage' in item:
            item['llmTokenUsage'] = LLMTokenUsage(**item['llmTokenUsage'])

        # Convert status string to enum
        if 'status' in item:
            item['status'] = JobStatus(item['status'])

        return JobRecord(**item)

    def update_job(self, job_id: str, updates: Dict[str, Any]) -> None:
        """Update a job record with partial data.

        Args:
            job_id: Job identifier.
            updates: Dictionary of fields to update.
        """
        # Build update expression dynamically
        update_expr_parts = []
        expr_attr_names = {}
        expr_attr_values = {}

        for key, value in updates.items():
            # Convert snake_case to camelCase for DynamoDB
            attr_name = self._to_camel_case(key)
            placeholder_name = f"#{attr_name}"
            placeholder_value = f":{attr_name}"

            update_expr_parts.append(f"{placeholder_name} = {placeholder_value}")
            expr_attr_names[placeholder_name] = attr_name

            # Handle special types
            if isinstance(value, JobStatus):
                expr_attr_values[placeholder_value] = value.value
            elif isinstance(value, LLMTokenUsage):
                expr_attr_values[placeholder_value] = value.model_dump(by_alias=True)
            else:
                expr_attr_values[placeholder_value] = value

        update_expression = "SET " + ", ".join(update_expr_parts)

        self.table.update_item(
            Key={'jobId': job_id},
            UpdateExpression=update_expression,
            ExpressionAttributeNames=expr_attr_names,
            ExpressionAttributeValues=expr_attr_values
        )

    @staticmethod
    def _to_camel_case(snake_str: str) -> str:
        """Convert snake_case to camelCase.

        Args:
            snake_str: Snake case string.

        Returns:
            Camel case string.
        """
        components = snake_str.split('_')
        return components[0] + ''.join(x.title() for x in components[1:])
