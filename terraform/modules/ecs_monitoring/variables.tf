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

variable "cluster_arn" {
  description = "ARN of the ECS cluster."
  type        = string
}

variable "service_names" {
  description = "List of ECS service names to monitor."
  type        = list(string)
  default     = []
}

variable "alb_arn" {
  description = "Application Load Balancer ARN for the ECS services."
  type        = string
}

variable "enable_dashboard" {
  description = "Toggle creation of the CloudWatch dashboard."
  type        = bool
  default     = true
}

variable "enable_service_alarms" {
  description = "Toggle creation of ECS service alarms."
  type        = bool
  default     = true
}

variable "enable_alb_alarms" {
  description = "Toggle creation of ALB alarms."
  type        = bool
  default     = true
}

variable "enable_alb_widgets" {
  description = "Toggle ALB widgets on the dashboard."
  type        = bool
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

variable "service_cpu_threshold" {
  description = "CPUUtilization percentage threshold per service."
  type        = number
  default     = 80
}

variable "service_memory_threshold" {
  description = "MemoryUtilization percentage threshold per service."
  type        = number
  default     = 80
}

variable "running_task_minimum" {
  description = "Minimum running tasks per service before alarming."
  type        = number
  default     = 1
}

variable "alb_5xx_threshold" {
  description = "Count of target 5XX errors per period before alarming."
  type        = number
  default     = 5
}

variable "alb_latency_threshold" {
  description = "TargetResponseTime threshold in seconds before alarming."
  type        = number
  default     = 1
}

variable "additional_tags" {
  description = "Tags to attach to alarms."
  type        = map(string)
  default     = {}
}
