variable "region" {
  description = "The AWS region to deploy resources in"
  type        = string
}

variable "environment" {
  description = "Environment name"
  type        = string
}

variable "ami_id" {
  description = "The AMI ID to use for the instance"
  type        = string
}

variable "instance_type" {
  description = "The instance type to use for the instance"
  type        = string
}

variable "subnet_id" {
  description = "The subnet ID to deploy the instance in"
  type        = string
}

variable "vpc_security_group_ids" {
  description = "A list of security group IDs to associate with the instance"
  type        = list(string)
}

# variable "user_data" {
#   description = "EC2 instance userdata script"
#   type        = string
# }

variable "authorized_keys" {
  description = "List of authorized SSH public keys for the instances"
  type        = list(string)
}

variable "volume_size" {
  description = "EBS volume size"
  type        = number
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

variable "route53_zone_name" {
  description = "Route53 zone name"
  type        = string
}

variable "route53_zone_id" {
  description = "Route53 zone id"
  type        = string
}
