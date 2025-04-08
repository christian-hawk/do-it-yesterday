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
