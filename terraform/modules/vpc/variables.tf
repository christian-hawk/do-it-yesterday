variable "vpc_cidr" {
  description = "CIDR VPC Block"
  type        = string
}

variable "availability_zones" {
  description = "List of availability zones in the region"
  type        = list(string)
}

variable "private_subnets" {
  description = "List of private subnets"
  type        = list(string)
}

variable "public_subnets" {
  description = "List of public subnets"
  type        = list(string)
}

variable "environment" {
  description = "Environment name"
  type        = string
}

variable "region" {
  description = "The AWS region"
  type        = string
}

variable "nat_ha" {
  description = "Enable high availability for NAT gateways"
  type        = bool
  default     = false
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

variable "endpoint_config" {
  description = "Map of VPC endpoint configurations."
  type = map(object({
    service_name       = string
    endpoint_type      = string # Valid values: "Interface" or "Gateway"
    private_dns        = optional(bool, false)
    security_group_ids = optional(list(string), []) # Applicable only for Interface endpoints
    subnet_ids         = optional(list(string), []) # Applicable only for Interface endpoints
    policy             = optional(string, null)     # IAM policy for the endpoint
  }))
}