# Terraform Module: AWS ECR Repository

This Terraform module allows you to create multiple AWS Elastic Container Registry (ECR) repositories.

## Features

- Create multiple ECR repositories with a single module instantiation.
- Configure the mutability of your image tags.
- Optionally enable vulnerability scanning on image push.

## Usage
```terraform
module "ecr" {
  source       = "../../modules/ecr"
  repositories = ["repo1", "repo2", "repo3"]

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
| [aws_ecr_repository.this](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/ecr_repository) | resource |

## Inputs

| Name | Description | Type | Default | Required |
|------|-------------|------|---------|:--------:|
| <a name="input_additional_tags"></a> [additional\_tags](#input\_additional\_tags) | Additional tags to add to all resources | `map(string)` | `{}` | no |
| <a name="input_image_tag_mutability"></a> [image\_tag\_mutability](#input\_image\_tag\_mutability) | The tag mutability setting for the repository. Must be either MUTABLE or IMMUTABLE. | `string` | `"MUTABLE"` | no |
| <a name="input_lifecycle_policy"></a> [lifecycle\_policy](#input\_lifecycle\_policy) | The JSON repository policy text to apply to the repository. | `string` | `"{}"` | no |
| <a name="input_repositories"></a> [repositories](#input\_repositories) | Set of names for the ECR repositories to be created. | `set(string)` | n/a | yes |
| <a name="input_scan_on_push"></a> [scan\_on\_push](#input\_scan\_on\_push) | Indicates whether images are scanned for known vulnerabilities on push. | `bool` | `false` | no |

## Outputs

| Name | Description |
|------|-------------|
| <a name="output_repository_urls"></a> [repository\_urls](#output\_repository\_urls) | Map of ECR repository URLs keyed by repository name. |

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
