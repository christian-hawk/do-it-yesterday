resource "aws_acm_certificate" "this" {
  domain_name       = var.acm_domain_name
  validation_method = "DNS"

  tags = merge({
    "Name" = "${var.environment}-${var.name}-acm"
  }, var.additional_tags)

  lifecycle {
    create_before_destroy = true
  }
}