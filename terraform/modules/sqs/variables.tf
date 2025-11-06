variable "queues" {
  description = <<EOT
Map of queues. Key = queue name (include `.fifo` if FIFO).
Options per queue:
- visibility_timeout_seconds (number)           default 600
- fifo (bool)                                   default false (ignored if key ends with .fifo)
- content_based_deduplication (bool)            default false
- max_receive_count (number)                    default 5
- dlq_suffix (string)                           default "-dlq" (".fifo" preserved for FIFO)
- tags (map(string))                            default {}
EOT
  type = map(object({
    visibility_timeout_seconds = optional(number, 600)
    fifo                       = optional(bool, false)
    content_based_deduplication= optional(bool, false)
    max_receive_count          = optional(number, 10)
    dlq_suffix                 = optional(string, "-dlq")
    tags                       = optional(map(string), {})
  }))
}


variable "region" {
  description = "The AWS region to use."
  type        = string
}

variable "additional_tags" {
  description = "Additional tags to apply to the ACM certificate."
  type        = map(string)
  default     = {}
}