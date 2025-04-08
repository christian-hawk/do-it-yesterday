# Terraform Module: IAM

This Terraform module allows you to create IAM identity provide, iam role necessary for Github Actions to connect to AWS. As well it configures password policy.

## Usage
```terraform
module "iam" {
  source = "../../modules/iam"

  minimum_password_length = 12
  openid_url              = "https://token.actions.githubusercontent.com"
  openid_audience_id      = "sts.amazonaws.com"
  open_id_thumbprint      = "d89e3bd43d5d909b47a18977aa9d5ce36cee184c"
  OIDC_audience           = "sts.amazonaws.com"
  github_org              = "org_name"
  github_repo_name        = "repo_name"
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
| [aws_iam_account_password_policy.strict](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/iam_account_password_policy) | resource |
| [aws_iam_openid_connect_provider.github](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/iam_openid_connect_provider) | resource |
| [aws_iam_role.github](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/iam_role) | resource |
| [aws_iam_role_policy_attachment.github](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/iam_role_policy_attachment) | resource |
| [aws_iam_policy_document.github_assume_role_policy](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/data-sources/iam_policy_document) | data source |

## Inputs

| Name | Description | Type | Default | Required |
|------|-------------|------|---------|:--------:|
| <a name="input_OIDC_audience"></a> [OIDC\_audience](#input\_OIDC\_audience) | Audience supplied to configure-aws-credentials. | `string` | `"sts.amazonaws.com"` | no |
| <a name="input_github_org"></a> [github\_org](#input\_github\_org) | GitHub organization/user name. | `string` | n/a | yes |
| <a name="input_github_repo_name"></a> [github\_repo\_name](#input\_github\_repo\_name) | GitHub repository name. | `string` | n/a | yes |
| <a name="input_minimum_password_length"></a> [minimum\_password\_length](#input\_minimum\_password\_length) | Minimum length of the IAM user password. | `number` | n/a | yes |
| <a name="input_open_id_thumbprint"></a> [open\_id\_thumbprint](#input\_open\_id\_thumbprint) | Thumbprint of the OpenID Connect provider. | `string` | n/a | yes |
| <a name="input_openid_audience_id"></a> [openid\_audience\_id](#input\_openid\_audience\_id) | Audience ID for the OpenID Connect provider. | `string` | n/a | yes |
| <a name="input_openid_url"></a> [openid\_url](#input\_openid\_url) | URL of the OpenID Connect provider. | `string` | n/a | yes |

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
