resource "aws_route53_record" "validation" {
  provider = aws.main

  for_each = {
    for dvo in var.domain_validation_options : dvo.domain_name => {
      name    = dvo.resource_record_name
      type    = dvo.resource_record_type
      value   = dvo.resource_record_value
      zone_id = var.zone_id
    }
  }

  name    = each.value.name
  type    = each.value.type
  records = [each.value.value]
  ttl     = 60
  zone_id = each.value.zone_id
}

resource "aws_acm_certificate_validation" "this" {
  certificate_arn = var.certificate_arn
}