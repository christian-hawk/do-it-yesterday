variable "acm_domain_name" {
  description = "The domain name for the ACM certificate."
  type        = string
}

variable "environment" {
  description = "Environment name"
  type        = string
}

variable "name" {
  description = "Name of the resource"
  type        = string
}

variable "additional_tags" {
  description = "Additional tags to apply to the ACM certificate."
  type        = map(string)
  default     = {}
}