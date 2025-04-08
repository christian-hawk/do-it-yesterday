# Terraform Module: AWS Certificate Manager validation

This Terraform module allows you automatically validate AWS certificate in Route53 hosted zone which is located in main account.

## Usage
```terraform
module "acm_validation" {
  source                    = "../../modules/acm_validation"
  domain_validation_options = module.acm.domain_validation_options
  zone_id                   = "Z103878220CSPR27K8YKB"
  certificate_arn           = "acm_certificate_arn"
}
```