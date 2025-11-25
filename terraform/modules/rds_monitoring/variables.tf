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

variable "db_instance_identifier" {
  description = "Override for the RDS instance identifier; defaults to <environment>-<name>-rds."
  type        = string
  default     = ""
}

variable "enable_dashboard" {
  description = "Toggle creation of the CloudWatch dashboard."
  type        = bool
  default     = true
}

variable "enable_alarms" {
  description = "Toggle creation of CloudWatch alarms."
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

variable "cpu_threshold" {
  description = "CPUUtilization percentage threshold."
  type        = number
  default     = 80
}

variable "freeable_memory_threshold_bytes" {
  description = "Minimum FreeableMemory in bytes before alerting."
  type        = number
  default     = 500000000
}

variable "free_storage_threshold_bytes" {
  description = "Minimum FreeStorageSpace in bytes before alerting."
  type        = number
  default     = 20000000000
}

variable "connection_threshold" {
  description = "DatabaseConnections threshold before alerting."
  type        = number
  default     = 200
}

variable "additional_tags" {
  description = "Tags to attach to alarms."
  type        = map(string)
  default     = {}
}
