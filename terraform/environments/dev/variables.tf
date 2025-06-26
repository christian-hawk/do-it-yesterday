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
  description = "Additional tags to apply to all resources"
  type        = map(string)
  default     = {}
}

variable "name" {
  description = "Name of the project"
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

variable vpn_clients_cidr_block {
  description = "The CIDR used for the VPN clients"
  type        = string
}

variable "enable_vpn" {
  description = "Enable VPN module (disable if SSO applications don't exist)"
  type        = bool
  default     = false
}