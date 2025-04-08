# Terraform Module: AWS Security Group

This Terraform module creates multiple AWS Security Groups with customizable ingress and egress rules.

## Usage
```terraform
module "security_groups" {
  source = "../../modules/security_group"

  vpc_id = "vpc-111222333444"
  security_group = {
    "sg1" = {
      name        = "sg1"
      description = "Some description"
      ingress_rules = [
        {
          from_port   = 80 # web
          to_port     = 80
          protocol    = "tcp"
          cidr_blocks = ["0.0.0.0/0"]
        },
        {
          from_port   = 443 # web
          to_port     = 443
          protocol    = "tcp"
          cidr_blocks = ["0.0.0.0/0"]
        },
      ]
      egress_rules = [
        {
          from_port   = 0
          to_port     = 65535
          protocol    = "tcp"
          cidr_blocks = ["0.0.0.0/0"]
        },
      ]
    },
    "sg2" = {
      name        = "sg2"
      description = "Some description"
      ingress_rules = [
        {
          from_port   = 5432
          to_port     = 5432
          protocol    = "tcp"
          cidr_blocks = ["172.31.0.0/16"]
        }
      ]
      egress_rules = [
        {
          from_port   = 80
          to_port     = 80
          protocol    = "tcp"
          cidr_blocks = ["0.0.0.0/0"]
        },
        {
          from_port   = 443
          to_port     = 443
          protocol    = "tcp"
          cidr_blocks = ["0.0.0.0/0"]
        },
      ]
    },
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
| [aws_security_group.sg](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/security_group) | resource |

## Inputs

| Name | Description | Type | Default | Required |
|------|-------------|------|---------|:--------:|
| <a name="input_additional_tags"></a> [additional\_tags](#input\_additional\_tags) | Additional tags to add to all resources | `map(string)` | `{}` | no |
| <a name="input_security_group"></a> [security\_group](#input\_security\_group) | Security group definitions | <pre>map(object({<br>    name        = string<br>    description = string<br>    ingress_rules = optional(list(object({<br>      from_port   = number<br>      to_port     = number<br>      protocol    = string<br>      cidr_blocks = list(string)<br>    })))<br>    egress_rules = optional(list(object({<br>      from_port   = number<br>      to_port     = number<br>      protocol    = string<br>      cidr_blocks = list(string)<br>    })))<br>  }))</pre> | n/a | yes |
| <a name="input_vpc_id"></a> [vpc\_id](#input\_vpc\_id) | ID of the VPC where the security group will be created | `any` | n/a | yes |

## Outputs

| Name | Description |
|------|-------------|
| <a name="output_security_group_info"></a> [security\_group\_info](#output\_security\_group\_info) | Information about the created security groups |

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
