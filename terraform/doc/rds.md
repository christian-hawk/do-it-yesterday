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