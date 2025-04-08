variable "zone_id" {
  description = "The Route 53 Hosted Zone ID."
  type        = string
}

variable "domain_validation_options" {
  description = "Domain validation options from ACM certificate"
  type = list(object({
    domain_name           = string
    resource_record_name  = string
    resource_record_type  = string
    resource_record_value = string
  }))
}

variable "certificate_arn" {
  type = string
}