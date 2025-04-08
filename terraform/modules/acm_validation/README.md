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

## Requirements

No requirements.

## Providers

| Name | Version |
|------|---------|
| <a name="provider_aws"></a> [aws](#provider\_aws) | n/a |
| <a name="provider_aws.main"></a> [aws.main](#provider\_aws.main) | n/a |

## Modules

No modules.

## Resources

| Name | Type |
|------|------|
| [aws_acm_certificate_validation.this](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/acm_certificate_validation) | resource |
| [aws_route53_record.validation](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/route53_record) | resource |

## Inputs

| Name | Description | Type | Default | Required |
|------|-------------|------|---------|:--------:|
| <a name="input_certificate_arn"></a> [certificate\_arn](#input\_certificate\_arn) | n/a | `string` | n/a | yes |
| <a name="input_domain_validation_options"></a> [domain\_validation\_options](#input\_domain\_validation\_options) | Domain validation options from ACM certificate | <pre>list(object({<br>    domain_name           = string<br>    resource_record_name  = string<br>    resource_record_type  = string<br>    resource_record_value = string<br>  }))</pre> | n/a | yes |
| <a name="input_zone_id"></a> [zone\_id](#input\_zone\_id) | The Route 53 Hosted Zone ID. | `string` | n/a | yes |

## Outputs

No outputs.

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
