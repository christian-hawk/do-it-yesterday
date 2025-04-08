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
