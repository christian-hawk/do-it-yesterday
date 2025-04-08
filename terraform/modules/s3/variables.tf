variable "environment" {
  description = "Environment name"
  type        = string
}

variable "additional_statements" {
  description = "Additional IAM policy statements"
  type = list(object({
    sid         = string
    effect      = string
    type        = string
    identifiers = list(string)
    actions     = list(string)
    resources   = list(string)
  }))
  default = []
}

variable "buckets" {
  description = "A map of S3 bucket configurations."
  type = map(object({
    versioning = bool
    public     = bool
  }))
  default = {}
}

variable "additional_tags" {
  description = "Additional tags to apply to the S3 buckets"
  type        = map(string)
  default     = {}
}

variable "name" {
  description = "Name of the project"
  type        = string
}