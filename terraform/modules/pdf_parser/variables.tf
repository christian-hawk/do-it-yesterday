variable "name" {
  description = "Name of the project"
  type        = string
}

variable "environment" {
  description = "Environment name"
  type        = string
}

variable "region" {
  description = "AWS region to deploy resources"
  type        = string
  
}

variable "ddb_table_name" {
  description = "Name of the DynamoDB table (e.g., JobsTable)"
  type        = string
  default     = "jobs-table"
}

variable "bucket_name" {
  description = "Name of the S3 bucket for processing files"
  type        = string
}

variable "additional_tags" {
  description = "Additional tags to apply to the S3 buckets"
  type        = map(string)
  default     = {}
}

variable "lambda_log_level" {
  description = "Log level for the Lambda function (e.g., DEBUG, INFO, WARN, ERROR)"
  type        = string
  default     = "INFO"
  
}

variable "gemini_api_key" {
  description = "API key for accessing Gemini services"
  type        = string
  sensitive   = true
  
}

variable "enable_api_auth" {
  description = "Whether to enable IAM authentication for the API handler Lambda function URL"
  type        = bool
  default     = false
}