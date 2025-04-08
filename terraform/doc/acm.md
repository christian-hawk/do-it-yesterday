# Terraform Module: AWS Certificate Manager

This Terraform module allows you to create certificate in AWS certificate manager which later can be used for any resource which requires certificate like AWS Elastic Load Balancer or CloudFront distribution.

## Usage
```terraform
module "acm" {
  source = "../../modules/acm"

  acm_domain_name = "*.domain.com"
  environment     = development
  name            = project_name
  additional_tags = {
    "Environment" = "dev"
    "Project"     = "project_name"
  }
}
```