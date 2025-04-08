variable "recovery_window_in_days" {
  description = "The number of days that Secrets Manager waits before it can delete the secret."
  type        = number
  default     = 30
}

variable "policy" {
  description = "The policy that defines permissions for this secret."
  type        = string
  default     = ""
}

variable "additional_tags" {
  description = "Additional tags to add to all resources"
  type        = map(string)
  default     = {}
}

variable "prevent_destroy" {
  description = "Whether to prevent the secret from being destroyed."
  type        = bool
  default     = false
}

variable "environment" {
  description = "Environment name"
  type        = string
}

variable "region" {
  description = "The AWS region"
  type        = string
}

variable "name" {
  description = "Name of the project"
  type        = string
}