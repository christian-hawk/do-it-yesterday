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

## Requirements

No requirements.

## Providers

| Name | Version |
|------|---------|
| <a name="provider_aws"></a> [aws](#provider\_aws) | n/a |

## Modules

No modules.

## Resources

| Name | Type |
|------|------|
| [aws_acm_certificate.this](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/acm_certificate) | resource |

## Inputs

| Name | Description | Type | Default | Required |
|------|-------------|------|---------|:--------:|
| <a name="input_acm_domain_name"></a> [acm\_domain\_name](#input\_acm\_domain\_name) | The domain name for the ACM certificate. | `string` | n/a | yes |
| <a name="input_additional_tags"></a> [additional\_tags](#input\_additional\_tags) | Additional tags to apply to the ACM certificate. | `map(string)` | `{}` | no |
| <a name="input_environment"></a> [environment](#input\_environment) | Environment name | `string` | n/a | yes |
| <a name="input_name"></a> [name](#input\_name) | Name of the resource | `string` | n/a | yes |

## Outputs

| Name | Description |
|------|-------------|
| <a name="output_certificate_arn"></a> [certificate\_arn](#output\_certificate\_arn) | The ARN of the ACM certificate. |
| <a name="output_domain_validation_options"></a> [domain\_validation\_options](#output\_domain\_validation\_options) | n/a |

## terraform-docs

To generate this document run the following command from repository directory where `README.md` file needs to be generated. Examples (/terraform/modules/acm or /terraform/environments/dev)

```shell
terraform-docs -c ../../.terraform-docs.yml --header-from ../../doc/HEADER_FILE_NAME . > README.md
```
example:
```shell
terraform-docs -c ../../.terraform-docs.yml --header-from ../../doc/acm.md . > README.md
```

Read more on installation and configuration of the `terraform-docs` tool here:
<https://terraform-docs.io/user-guide/>
