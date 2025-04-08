variable "name" {
  description = "Name of the project"
  type        = string
}

variable "environment" {
  description = "Environment name"
  type        = string
}

variable "aws_client_vpn_saml_application_arn" {
  description = "The ARN for the AWS client VPN SAML Application in Identity Center"
  type        = string
}

variable "aws_client_vpn_portal_saml_application_arn" {
  description = "The ARN for the AWS client VPN Portal SAML Application in Identity Center"
  type        = string
}

variable vpn_server_acm_certificate_arn {
  description = "The ARN for the ACM cert to be used by the vpn endpoint"
  type        = string
}

variable "subnet_id" {
  description = "The subnet ID to fr the VPN attachement"
  type        = string
}

variable "vpc_id" {
  description = "The VPC ID to deploy the VPN in"
  type        = string
}

variable "client_cidr" {
  description = "The CIDR used for the VPN clients"
  type        = string
}

variable "additional_tags" {
  description = "Additional tags to apply to the ACM certificate."
  type        = map(string)
  default     = {}
}

variable "security_group_id" {
  description = "Security group to associate the the VPN endpoint"
  type        = string
}

variable "target_network_cidr" {
  description = "Target VPN Cidr. Usually same as VPC Cidr"
  type        = string
}