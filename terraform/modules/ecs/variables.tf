variable "vpc_id" {
  description = "VPC ID where the ECS and ALB will be deployed"
  type        = string
}

#variable "subnet_ids" {
#  description = "Subnets for the ALB"
#  type        = list(string)
#}

variable "containers" {
  description = "List of container definitions"
  type = list(object({
    name          = string
    image         = string
    cpu           = number
    memory        = number
    desired_count = number
    port_mapping = list(object({
      containerPort = number
      hostPort      = number
    }))
    port                 = number
    log_stream_name      = string
    health_check_path    = string
    enable_load_balancer = bool
    environment = list(object({
      name  = string
      value = string
    }))
  }))
  default = []
}

variable "init_containers" {
  description = "List of one-off container definitions"
  type = list(object({
    name          = string
    image         = string
    command       = list(string)
    cpu           = number
    memory        = number
    desired_count = number

    log_stream_name      = string
    environment = list(object({
      name  = string
      value = string
    }))
  }))
  default = []
}

variable "alb_security_groups" {
  description = "List of security group IDs to assign to the ALB."
  type        = list(string)
  default     = []
}

variable "region" {
  description = "The AWS region."
  type        = string
}

variable "alb_tls_cert_arn" {
  description = "The https listner certificate arn"
  type        = string
}

variable "subnet_ids_private" {
  description = "Private subnet IDs"
  type        = list(string)
}

variable "security_group_id" {
  description = "Security group ID"
  type        = string
}

variable "public_subnet_ids" {
  description = "List of IDs of public subnets"
  type        = list(string)
}

variable "account_id" {
  description = "AWS Acount ID"
  type        = string
}

variable "log_retention_in_days" {
  description = "Specifies the number of days you want to retain log events in the specified log group."
  type        = number
}

variable "additional_tags" {
  description = "Additional tags to add to all resources"
  type        = map(string)
  default     = {}
}

variable "environment" {
  description = "Environment name"
  type        = string
}

variable "name" {
  description = "Name of the project"
  type        = string
}

variable "route53_zone_name" {
  description = "Route53 zone name"
  type        = string
}

variable "route53_zone_id" {
  description = "Route53 zone id"
  type        = string
}

variable "lb_internal" {
  description = "Whether ALB is internal"
  type        = bool
}

variable "env_in_header_condition" {
  description = "Whether need to add environment name in host_header of lb listener"
  type        = bool
}

variable "idle_timeout" {
  description = "LB idle timeout"
  type        = number
  default     = 60
}

variable "vpc_cidr" {
  description = "The VPC CIDR block"
  type        = string
  default     = "10.0.0.0/8"
}
