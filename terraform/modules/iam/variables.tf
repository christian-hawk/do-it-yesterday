variable "minimum_password_length" {
  description = "Minimum length of the IAM user password."
  type        = number
}

variable "openid_url" {
  description = "URL of the OpenID Connect provider."
  type        = string
}

variable "openid_audience_id" {
  description = "Audience ID for the OpenID Connect provider."
  type        = string
}

variable "open_id_thumbprint" {
  description = "Thumbprint of the OpenID Connect provider."
  type        = string
}

variable "OIDC_audience" {
  description = "Audience supplied to configure-aws-credentials."
  type        = string
  default     = "sts.amazonaws.com"
}

variable "github_org" {
  description = "GitHub organization/user name."
  type        = string
}

variable "github_repos" {
  description = "GitHub repositories."
  type        = list(string)
}