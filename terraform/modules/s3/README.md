# Terraform Module: AWS S3

This module provisions a set of AWS S3 Buckets with names prefixed by the specified environment.

## Features

- Creates one or more S3 buckets based on the provided list of bucket names, prefixed by the specified environment.
- Optionally you can make bucket public.
- Optionally you can make bucket versioned.

## Usage
```terraform
module "s3" {
  source = "../../modules/s3"

  environment          = "development"
  name                 = "project_name"
  buckets = {
    "test-bucket" = {
      versioning  = true
      public      = false
    }
  }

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
| [aws_s3_bucket.buckets](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/s3_bucket) | resource |
| [aws_s3_bucket_policy.s3_policy](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/s3_bucket_policy) | resource |
| [aws_s3_bucket_public_access_block.public_access_block](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/s3_bucket_public_access_block) | resource |
| [aws_s3_bucket_versioning.bucket_versioning](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/s3_bucket_versioning) | resource |
| [aws_iam_policy_document.s3_policy](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/data-sources/iam_policy_document) | data source |

## Inputs

| Name | Description | Type | Default | Required |
|------|-------------|------|---------|:--------:|
| <a name="input_additional_statements"></a> [additional\_statements](#input\_additional\_statements) | Additional IAM policy statements | <pre>list(object({<br>    sid         = string<br>    effect      = string<br>    type        = string<br>    identifiers = list(string)<br>    actions     = list(string)<br>    resources   = list(string)<br>  }))</pre> | `[]` | no |
| <a name="input_additional_tags"></a> [additional\_tags](#input\_additional\_tags) | Additional tags to apply to the S3 buckets | `map(string)` | `{}` | no |
| <a name="input_buckets"></a> [buckets](#input\_buckets) | A map of S3 bucket configurations. | <pre>map(object({<br>    versioning = bool<br>    public     = bool<br>  }))</pre> | `{}` | no |
| <a name="input_environment"></a> [environment](#input\_environment) | Environment name | `string` | n/a | yes |
| <a name="input_name"></a> [name](#input\_name) | Name of the project | `string` | n/a | yes |

## Outputs

| Name | Description |
|------|-------------|
| <a name="output_bucket_arns"></a> [bucket\_arns](#output\_bucket\_arns) | Output ARNs of the created buckets as a list of strings |
| <a name="output_bucket_ids"></a> [bucket\_ids](#output\_bucket\_ids) | Output IDs of the created buckets as a list of strings |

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
