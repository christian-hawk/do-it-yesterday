# Terraform Module: AWS Simple Email Service

This module configures and validates identities in AWS SES.

## Usage
```terraform
module "ses" {
  source = "../../modules/ses"

  environment     = var.environment
  name            = var.name
  domain          =  "${var.environment}-${var.name}.onteammateai.com"
  route53_zone_id = "Z103878220CSPR27K8YKB"

  additional_tags = var.additional_tags
}

data "aws_secretsmanager_secret_version" "smtp_creds_version" {
  secret_id = module.ses.smtp_secret_id
}

locals {
  smtp_creds  = jsondecode(data.aws_secretsmanager_secret_version.smtp_creds_version.secret_string)
}
```
