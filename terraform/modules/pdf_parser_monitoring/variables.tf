variable "environment" {
  description = "Environment name."
  type        = string
}

variable "name" {
  description = "Project name."
  type        = string
}

variable "region" {
  description = "AWS region for metrics."
  type        = string
}

variable "state_machine_arn" {
  description = "Optional override for the Step Functions state machine ARN; defaults to the module's computed ARN."
  type        = string
  default     = null
}

variable "dynamodb_table_name" {
  description = "Optional override for the DynamoDB table name; defaults to <environment>-<name>-<dynamodb_table_suffix>."
  type        = string
  default     = null
}

variable "dynamodb_table_suffix" {
  description = "Suffix appended to environment/name when deriving the DynamoDB table name."
  type        = string
  default     = "jobs-table"
}

variable "lambda_function_names" {
  description = "Optional overrides for Lambda function names keyed by logical role."
  type        = map(string)
  default     = {}
}

variable "enable_dashboard" {
  description = "Toggle creation of the CloudWatch dashboard."
  type        = bool
  default     = true
}

variable "enable_alarms" {
  description = "Toggle creation of alarms."
  type        = bool
  default     = true
}

variable "enable_lambda_alarms" {
  description = "Toggle alarms on Lambda errors/throttles."
  type        = bool
  default     = true
}

variable "enable_state_machine_alarms" {
  description = "Toggle alarms on Step Functions failures/timeouts."
  type        = bool
  default     = true
}

variable "enable_dynamodb_alarms" {
  description = "Toggle alarms on DynamoDB throttles/system errors."
  type        = bool
  default     = true
}

variable "alarm_actions" {
  description = "SNS topics or other ARNs to notify when alarms fire."
  type        = list(string)
  default     = []
}

variable "ok_actions" {
  description = "SNS topics or other ARNs to notify when alarms recover."
  type        = list(string)
  default     = []
}

variable "dashboard_name" {
  description = "Override for the dashboard name."
  type        = string
  default     = ""
}

variable "alarm_period" {
  description = "Period, in seconds, for alarm evaluations."
  type        = number
  default     = 300
}

variable "lambda_error_threshold" {
  description = "Errors threshold per evaluation window before alarming."
  type        = number
  default     = 1
}

variable "lambda_error_evaluation_periods" {
  description = "Number of evaluation periods for Lambda error alarms."
  type        = number
  default     = 1
}

variable "lambda_throttle_threshold" {
  description = "Throttle threshold per evaluation window before alarming."
  type        = number
  default     = 1
}

variable "lambda_throttle_evaluation_periods" {
  description = "Number of evaluation periods for Lambda throttle alarms."
  type        = number
  default     = 1
}

variable "state_machine_failure_threshold" {
  description = "Failed executions threshold per evaluation window before alarming."
  type        = number
  default     = 1
}

variable "state_machine_timeout_threshold" {
  description = "Timed-out executions threshold per evaluation window before alarming."
  type        = number
  default     = 1
}

variable "state_machine_evaluation_periods" {
  description = "Number of evaluation periods for Step Functions alarms."
  type        = number
  default     = 1
}

variable "dynamodb_throttle_threshold" {
  description = "Throttle threshold per evaluation window before alarming."
  type        = number
  default     = 1
}

variable "dynamodb_evaluation_periods" {
  description = "Number of evaluation periods for DynamoDB alarms."
  type        = number
  default     = 1
}

variable "additional_tags" {
  description = "Tags to attach to alarms."
  type        = map(string)
  default     = {}
}
