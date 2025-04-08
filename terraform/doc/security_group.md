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