variable "environment" {
  description = "Environment name"
}

variable "allocated_storage" {
  description = "Allocated storage for RDS instance"
}

variable "max_allocated_storage" {
  description = "is configured, this argument represents the initial storage allocation and differences from the configuration will be ignored automatically when Storage Autoscaling occurs"
}

variable "storage_type" {
  description = "Storage type for RDS instance"
}

variable "engine" {
  description = "Database engine (e.g., postgres, mysql)"
}

variable "engine_version" {
  description = "Database engine version"
}

variable "identifier" {
  description = "Database name"
}

variable "instance_class" {
  description = "RDS instance class (e.g., db.t2.micro)"
}

variable "db_name" {
  description = "Database name"
}

variable "db_username" {
  description = "Database username"
}

variable "db_password" {
  description = "Database password"
}

variable "parameter_group_name" {
  description = "Name of the DB parameter group"
}

variable "vpc_id" {
  description = "The VPC ID"
}

variable "subnet_ids" {
  description = "Subnets IDs"
  type        = list(string)
}

variable "cidr_block" {
  description = "VPC cidr"
  type        = string
}

variable "backup_window" {
  description = "The daily time range (in UTC) during which automated backups are created if they are enabled."
  type        = string
}

variable "enabled_cloudwatch_logs_exports" {
  description = "Set of log types to enable for exporting to CloudWatch logs. "
  type        = list(string)
}

variable "backup_retention_period" {
  description = "The days to retain backups for. "
  type        = string
}

variable "vpc_security_group_ids" {
  description = "List of security group ids"
  type        = list(string)
}

variable "additional_tags" {
  description = "Additional tags to add to all resources"
  type        = map(string)
  default     = {}
}

variable "name" {
  description = "Name of the project"
  type        = string
}

variable "publicly_accessible" {
  description = "Whether RDS is publicly available"
  type        = bool
  default     = false
}

variable "allow_major_version_upgrade" {
  description = "Indicates that major version upgrades are allowed"
  type        = bool
  default     = false
}

variable "auto_minor_version_upgrade" {
  description = "Indicates that minor version upgrades are applied automatically to the DB instance during the maintenance window"
  type        = bool
  default     = false
}