variable "name" {
  description = "Lambda function name"
  type        = string
}

variable "environment" {
  description = "Environment name (e.g., dev, staging, prod)"
  type        = string
}

variable "environment_variables" {
  description = "Map of environment variables"
  type        = map(string)
  default     = {}
}

variable "shutdown_schedule_expression" {
  description = "Optional EventBridge cron expression (e.g., 'cron(0 18 * * ? *)')"
  type        = string
  default     = null
}
variable "wakeup_schedule_expression" {
  description = "Optional EventBridge cron expression (e.g., 'cron(0 18 * * ? *)')"
  type        = string
  default     = null
}
variable "additional_tags" {
  description = "Additional tags to apply to the resources"
  type        = map(string)
  default     = {}
}

variable "apigw_custom_domains" {
  description = "List of custom domains for API Gateway"
  type        = list(string)
  default     = []
}

variable "certificate_arn" {
  description = "ARN of the ACM certificate for API Gateway custom domain"
  type        = string
  default     = ""
}
