# Terraform Module: AWS RDS

This Terraform module creates an Amazon RDS (Relational Database Service) in AWS.

## Features

- Encryption enabled.
- Deletion protection enabled.
- RDS is Private.

## Usage
```terraform
module "rds" {
  source                          = "../../modules/rds"

  allocated_storage               = 20
  max_allocated_storage           = 80
  identifier                      = "rds-name"
  storage_type                    = "gp3"
  engine                          = "postgres"
  engine_version                  = "12.17"
  instance_class                  = "db.t3.micro"
  db_name                         = "db_name"
  db_username                     = "postgres"
  db_password                     = "password"
  parameter_group_name            = "default.postgres12"
  environment                     = "eu-central-1"
  name                            = "project_name"
  vpc_id                          = "vpc-1213123123"
  subnet_ids                      = ["subnet-11111", "subnet-22222"]
  backup_window                   = "01:00-03:00"
  enabled_cloudwatch_logs_exports = ["postgresql", "upgrade"]
  backup_retention_period         = "7"
  cidr_block                      = "10.0.0.0/16"
  vpc_security_group_ids          = ["sg-11111111"]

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
| [aws_db_instance.this](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/db_instance) | resource |
| [aws_db_subnet_group.rds](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/db_subnet_group) | resource |

## Inputs

| Name | Description | Type | Default | Required |
|------|-------------|------|---------|:--------:|
| <a name="input_additional_tags"></a> [additional\_tags](#input\_additional\_tags) | Additional tags to add to all resources | `map(string)` | `{}` | no |
| <a name="input_allocated_storage"></a> [allocated\_storage](#input\_allocated\_storage) | Allocated storage for RDS instance | `any` | n/a | yes |
| <a name="input_backup_retention_period"></a> [backup\_retention\_period](#input\_backup\_retention\_period) | The days to retain backups for. | `string` | n/a | yes |
| <a name="input_backup_window"></a> [backup\_window](#input\_backup\_window) | The daily time range (in UTC) during which automated backups are created if they are enabled. | `string` | n/a | yes |
| <a name="input_cidr_block"></a> [cidr\_block](#input\_cidr\_block) | VPC cidr | `string` | n/a | yes |
| <a name="input_db_name"></a> [db\_name](#input\_db\_name) | Database name | `any` | n/a | yes |
| <a name="input_db_password"></a> [db\_password](#input\_db\_password) | Database password | `any` | n/a | yes |
| <a name="input_db_username"></a> [db\_username](#input\_db\_username) | Database username | `any` | n/a | yes |
| <a name="input_enabled_cloudwatch_logs_exports"></a> [enabled\_cloudwatch\_logs\_exports](#input\_enabled\_cloudwatch\_logs\_exports) | Set of log types to enable for exporting to CloudWatch logs. | `list(string)` | n/a | yes |
| <a name="input_engine"></a> [engine](#input\_engine) | Database engine (e.g., postgres, mysql) | `any` | n/a | yes |
| <a name="input_engine_version"></a> [engine\_version](#input\_engine\_version) | Database engine version | `any` | n/a | yes |
| <a name="input_environment"></a> [environment](#input\_environment) | Environment name | `any` | n/a | yes |
| <a name="input_identifier"></a> [identifier](#input\_identifier) | Database name | `any` | n/a | yes |
| <a name="input_instance_class"></a> [instance\_class](#input\_instance\_class) | RDS instance class (e.g., db.t2.micro) | `any` | n/a | yes |
| <a name="input_max_allocated_storage"></a> [max\_allocated\_storage](#input\_max\_allocated\_storage) | is configured, this argument represents the initial storage allocation and differences from the configuration will be ignored automatically when Storage Autoscaling occurs | `any` | n/a | yes |
| <a name="input_name"></a> [name](#input\_name) | Name of the project | `string` | n/a | yes |
| <a name="input_parameter_group_name"></a> [parameter\_group\_name](#input\_parameter\_group\_name) | Name of the DB parameter group | `any` | n/a | yes |
| <a name="input_storage_type"></a> [storage\_type](#input\_storage\_type) | Storage type for RDS instance | `any` | n/a | yes |
| <a name="input_subnet_ids"></a> [subnet\_ids](#input\_subnet\_ids) | Subnets IDs | `list(string)` | n/a | yes |
| <a name="input_vpc_id"></a> [vpc\_id](#input\_vpc\_id) | The VPC ID | `any` | n/a | yes |
| <a name="input_vpc_security_group_ids"></a> [vpc\_security\_group\_ids](#input\_vpc\_security\_group\_ids) | List of security group ids | `list(string)` | n/a | yes |

## Outputs

| Name | Description |
|------|-------------|
| <a name="output_arn"></a> [arn](#output\_arn) | n/a |
| <a name="output_db_name"></a> [db\_name](#output\_db\_name) | n/a |
| <a name="output_rds_address"></a> [rds\_address](#output\_rds\_address) | n/a |
| <a name="output_rds_endpoint"></a> [rds\_endpoint](#output\_rds\_endpoint) | n/a |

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
