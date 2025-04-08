# Development Environment (Dev)

This Terraform environment configuration deploys resources for the development environment to AWS. It uses the modules defined in this project to provision infrastructure.

## Prerequisites

Before using this environment configuration, ensure you have the following prerequisites in place:

- Terraform installed (version >= 1.5.7).
- AWS CLI configured with appropriate credentials by exporting AWS access keys from SSO page.

## Usage

To deploy the development environment, follow these steps:

1. Change into the `environments/dev` directory: cd environments/dev

2. Initialize Terraform: `terraform init`

3. Review the configuration in `main.tf`, `variables.tf`, and `terraform.tfvars` to ensure it matches your requirements.

4. Apply the configuration: `terraform apply`

5. Confirm the changes by typing `yes` when prompted.

6. Terraform will provision the specified resources in the development environment.

## Configuration

The configuration for the development environment can be found in the following files:

- `main.tf`: Defines the resources to be provisioned, including VPC, ECS instances, RDS databases and etc.
- `variables.tf`: Contains input variables used in the environment configuration.
- `terraform.tfvars`: Specifies the values for input variables.
- `backend.tf`: Contains terraform backend configuration.
- `providers.tf`: Contains provider configuration.

## Post-Deployment

After the deployment is complete, you can access the provisioned resources in the development environment:

- ECS tasks: aws ecs execute-command to enter container shell and execute commands inside container. Requirements: aws cli installed and AWS access keys exported.
```
aws ecs execute-command  \
    --region eu-central-1 \
    --cluster dev-trivantus-ecs-cluster \
    --task ef6260ed8aab49cf926667ab0c52c313 \
    --container backend \
    --command "/bin/bash" \
    --interactive
```
- RDS Databases: Use connection URL provided inside AWS Console (RDS -> Databases -> choose database -> Endpoint). Username and Password in AWS secret manager. EC2 bastion host must be used to connect to RDS.

## Cleanup

To destroy the resources provisioned in the development environment, you can use the following command: `terraform destroy`. There is a chance that you would need to run it multiple times.


Remember to review the changes before confirming.

## Note

This README provides a basic overview of the development environment configuration. For more detailed information, refer to the individual module READMEs and Terraform documentation.

## Specifics
AWS certificates can be automatically validated by creating necessary CNAME records in Route53 using `acm_validate` terraform module. Due to the fact that same wildcard domain (*.domain.com) is used in certificate, in all environments, CNAME records from certificate may be identical, which means that in one environment it will be created, but in other failed due to record already exists.
What to do:
- if this record already exists before terraform (like for `onteammateai.com` domain), comment `acm_validate` module in `environments/dev/main` and `environments/prod/main`.
- if new domain will be used, `acm_validate` can be used in prod environment, but commented for dev. (Used just in one environment)

Cross-account Route53 record creation is using different provider with assume-role `arn:aws:iam::346729968912:role/route53-crossaccount-role`. Since Hosted zone located in main account, this role must be there to manage cross-account Route53 record creation.