# Terraform Module: AWS Secret Manager

This module provisions an AWS Secret Manager with possibility to add custom policy.

## Usage
```terraform
module "secret_manager" {
  source = "../../modules/secrets_manager"

  environment = "development"
  region      = "eu-central-1"
  name        = "project_name"

  recovery_window_in_days = 7
  policy = jsonencode({
    "Version" : "2012-10-17",
    "Statement" : [
      {
        "Effect" : "Allow",
        "Principal" : {
          "AWS" : "arn:aws:iam::${data.aws_caller_identity.current.id}:root"
        },
        "Action" : "secretsmanager:GetSecretValue",
        "Resource" : "*"
      }
    ]
  })

  additional_tags = {
    "Environment" = "dev"
    "Project"     = "project_name"
  }
}

data "aws_secretsmanager_secret_version" "secret_version" {
  secret_id = module.secret_manager.secret_id
}

locals {
  secrets = jsondecode(data.aws_secretsmanager_secret_version.secret_version.secret_string)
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
| [aws_secretsmanager_secret.this](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/secretsmanager_secret) | resource |
| [aws_secretsmanager_secret_policy.this](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/secretsmanager_secret_policy) | resource |

## Inputs

| Name | Description | Type | Default | Required |
|------|-------------|------|---------|:--------:|
| <a name="input_additional_tags"></a> [additional\_tags](#input\_additional\_tags) | Additional tags to add to all resources | `map(string)` | `{}` | no |
| <a name="input_environment"></a> [environment](#input\_environment) | Environment name | `string` | n/a | yes |
| <a name="input_name"></a> [name](#input\_name) | Name of the project | `string` | n/a | yes |
| <a name="input_policy"></a> [policy](#input\_policy) | The policy that defines permissions for this secret. | `string` | `""` | no |
| <a name="input_prevent_destroy"></a> [prevent\_destroy](#input\_prevent\_destroy) | Whether to prevent the secret from being destroyed. | `bool` | `false` | no |
| <a name="input_recovery_window_in_days"></a> [recovery\_window\_in\_days](#input\_recovery\_window\_in\_days) | The number of days that Secrets Manager waits before it can delete the secret. | `number` | `30` | no |
| <a name="input_region"></a> [region](#input\_region) | The AWS region | `string` | n/a | yes |

## Outputs

| Name | Description |
|------|-------------|
| <a name="output_secret_arn"></a> [secret\_arn](#output\_secret\_arn) | The ARN of the secret. |
| <a name="output_secret_id"></a> [secret\_id](#output\_secret\_id) | The ID of the secret. |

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
