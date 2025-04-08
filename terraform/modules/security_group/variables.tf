variable "vpc_id" {
  description = "ID of the VPC where the security group will be created"
}

variable "security_group" {
  description = "Security group definitions"
  type = map(object({
    name        = string
    description = string
    ingress_rules = optional(list(object({
      from_port   = number
      to_port     = number
      protocol    = string
      cidr_blocks = list(string)
    })))
    egress_rules = optional(list(object({
      from_port   = number
      to_port     = number
      protocol    = string
      cidr_blocks = list(string)
    })))
  }))
}

variable "additional_tags" {
  description = "Additional tags to add to all resources"
  type        = map(string)
  default     = {}
}