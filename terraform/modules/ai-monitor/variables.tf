variable "ecs_cluster_arn" {
  description = "ARN of the ECS cluster to run the task in"
  type        = string
}

variable "environment" {
  description = "Environment name (e.g. dev, prod)"
  type        = string
}

variable "name" {
  description = "Application/service short name used in resource names"
  type        = string
}

variable "alb_arn" {
  description = "ARN of the Application Load Balancer (used for context)"
  type        = string
}

variable "route53_zone_name" {
  description = "Route53 zone name used for the AI monitor host record"
  type        = string
}

variable "route53_zone_id" {
  description = "Route53 zone id used for the AI monitor host record"
  type        = string
}

variable "host_name" {
  description = "Subdomain prefix to use for the AI monitor host record"
  type        = string
  default     = "ai-monitor"
}

variable "listener_port" {
  description = "Port number for the ALB listener to create (e.g. 80 or 443)"
  type        = number
  default     = 443
}

variable "certificate_arn" {
  description = "(Required for HTTPS) TLS certificate ARN to attach to the listener. Leave empty for plain HTTP."
  type        = string
  default     = ""
}

variable "sns_emails" {
  description = "List of email addresses to subscribe to alerts"
  type        = list(string)
}

variable "ecr_image_url" {
  description = "ECR image URL for the monitoring container"
  type        = string
}

variable "schedule_cron" {
  description = "Schedule expression (cron or rate) for the daily run, e.g. 'cron(0 6 * * ? *)'"
  type        = string
}

variable "vpc_id" {
  description = "VPC id for target group and network configuration"
  type        = string
}

variable "subnets" {
  description = "List of subnet ids for Fargate tasks (awsvpc)"
  type        = list(string)
}

variable "security_groups" {
  description = "List of security group ids to assign to the Fargate tasks"
  type        = list(string)
}

variable "container_port" {
  description = "Container port the app listens on"
  type        = number
  default     = 8080
}


variable "cpu" {
  description = "CPU units for task"
  type        = number
  default     = 256
}

variable "memory" {
  description = "Memory (MiB) for task"
  type        = number
  default     = 512
}

variable "desired_count" {
  description = "Desired count for the ECS service"
  type        = number
  default     = 1
}

variable "alb_rule_priority" {
  description = "Priority for the ALB listener rule (ensure uniqueness)"
  type        = number
  default     = 1000
}

variable "env_vars" {
  description = "Map of environment variables to set in the container"
  type        = map(string)
  default     = { var1 = "value1", var2 = "value2" }
}

variable "alb_security_group_id" {
  description = "ALB SG to allow inbound traffic on tg port"
  type        = string
  default     = ""
}

variable "additional_tags" {
  description = "Additional tags to apply to resources"
  type        = map(string)
  default     = {}

}
