variable "repositories" {
  description = "Set of names for the ECR repositories to be created."
  type        = set(string)
}

variable "image_tag_mutability" {
  description = "The tag mutability setting for the repository. Must be either MUTABLE or IMMUTABLE."
  type        = string
  default     = "MUTABLE"
}

variable "scan_on_push" {
  description = "Indicates whether images are scanned for known vulnerabilities on push."
  type        = bool
  default     = false
}

variable "lifecycle_policy" {
  description = "The JSON repository policy text to apply to the repository."
  type        = string
  default     = "{}"
}

variable "additional_tags" {
  description = "Additional tags to add to all resources"
  type        = map(string)
  default     = {}
}

variable "max_images_to_retain" {
  type    = number
  default = 5
}