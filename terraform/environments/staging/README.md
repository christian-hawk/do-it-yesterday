# Development Environment (Staging)

This Terraform environment configuration deploys resources for the development environment to AWS. It uses the modules defined in this project to provision infrastructure.

## Prerequisites

Before using this environment configuration, ensure you have the following prerequisites in place:

- Terraform installed (version >= 1.5.7).
- AWS CLI configured with appropriate credentials by exporting AWS access keys from SSO page.

## Usage

To deploy the development environment, follow these steps:

1. Change into the `environments/staging` directory: cd environments/staging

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
    --cluster staging-qc-ecs-cluster \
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
- if this record already exists before terraform (like for `onteammateai.com` domain), comment `acm_validate` module in `environments/staging/main` and `environments/prod/main`.
- if new domain will be used, `acm_validate` can be used in prod environment, but commented for staging. (Used just in one environment)

Cross-account Route53 record creation is using different provider with assume-role `arn:aws:iam::346729968912:role/route53-crossaccount-role`. Since Hosted zone located in main account, this role must be there to manage cross-account Route53 record creation.

## Requirements

| Name | Version |
|------|---------|
| <a name="requirement_terraform"></a> [terraform](#requirement\_terraform) | >= 1.0.0 |
| <a name="requirement_aws"></a> [aws](#requirement\_aws) | >= 5.87.0 |

## Providers

| Name | Version |
|------|---------|
| <a name="provider_aws"></a> [aws](#provider\_aws) | 5.94.1 |

## Modules

| Name | Source | Version |
|------|--------|---------|
| <a name="module_acm"></a> [acm](#module\_acm) | ../../modules/acm | n/a |
| <a name="module_acm_validation"></a> [acm\_validation](#module\_acm\_validation) | ../../modules/acm_validation | n/a |
| <a name="module_ec2_bastion"></a> [ec2\_bastion](#module\_ec2\_bastion) | ../../modules/ec2_bastion | n/a |
| <a name="module_ecr"></a> [ecr](#module\_ecr) | ../../modules/ecr | n/a |
| <a name="module_ecs"></a> [ecs](#module\_ecs) | ../../modules/ecs | n/a |
| <a name="module_iam"></a> [iam](#module\_iam) | ../../modules/iam | n/a |
| <a name="module_rds"></a> [rds](#module\_rds) | ../../modules/rds | n/a |
| <a name="module_secret_manager"></a> [secret\_manager](#module\_secret\_manager) | ../../modules/secrets_manager | n/a |
| <a name="module_security_groups"></a> [security\_groups](#module\_security\_groups) | ../../modules/security_group | n/a |
| <a name="module_vpc"></a> [vpc](#module\_vpc) | ../../modules/vpc | n/a |
| <a name="module_vpn"></a> [vpn](#module\_vpn) | ../../modules/vpn | n/a |

## Resources

| Name | Type |
|------|------|
| [aws_caller_identity.current](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/data-sources/caller_identity) | data source |
| [aws_secretsmanager_secret_version.secret_version](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/data-sources/secretsmanager_secret_version) | data source |

## Inputs

| Name | Description | Type | Default | Required |
|------|-------------|------|---------|:--------:|
| <a name="input_additional_tags"></a> [additional\_tags](#input\_additional\_tags) | Additional tags to apply to all resources | `map(string)` | `{}` | no |
| <a name="input_availability_zones"></a> [availability\_zones](#input\_availability\_zones) | List of availability zones in the region | `list(string)` | n/a | yes |
| <a name="input_aws_client_vpn_portal_saml_application_arn"></a> [aws\_client\_vpn\_portal\_saml\_application\_arn](#input\_aws\_client\_vpn\_portal\_saml\_application\_arn) | The ARN for the AWS client VPN Portal SAML Application in Identity Center | `string` | n/a | yes |
| <a name="input_aws_client_vpn_saml_application_arn"></a> [aws\_client\_vpn\_saml\_application\_arn](#input\_aws\_client\_vpn\_saml\_application\_arn) | The ARN for the AWS client VPN SAML Application in Identity Center | `string` | n/a | yes |
| <a name="input_environment"></a> [environment](#input\_environment) | Environment name | `string` | n/a | yes |
| <a name="input_name"></a> [name](#input\_name) | Name of the project | `string` | n/a | yes |
| <a name="input_nat_ha"></a> [nat\_ha](#input\_nat\_ha) | Enable high availability for NAT gateways | `bool` | `false` | no |
| <a name="input_private_subnets"></a> [private\_subnets](#input\_private\_subnets) | List of private subnets | `list(string)` | n/a | yes |
| <a name="input_public_subnets"></a> [public\_subnets](#input\_public\_subnets) | List of public subnets | `list(string)` | n/a | yes |
| <a name="input_region"></a> [region](#input\_region) | The AWS region | `string` | n/a | yes |
| <a name="input_vpc_cidr"></a> [vpc\_cidr](#input\_vpc\_cidr) | CIDR VPC Block | `string` | n/a | yes |
| <a name="input_vpn_clients_cidr_block"></a> [vpn\_clients\_cidr\_block](#input\_vpn\_clients\_cidr\_block) | The CIDR used for the VPN clients | `string` | n/a | yes |

## Outputs

No outputs.

## terraform-docs

To generate this document run the following command from repository directory where `README.md` file needs to be generated. Examples (/terraform/modules/acm or /terraform/environments/staging)

```shell
terraform-docs -c ../../.terraform-docs.yml --header-from ../../doc/HEADER_FILE_NAME . > README.md
```
example:
```shell
terraform-docs -c ../../.terraform-docs.yml --header-from ../../doc/acm.md . > README.md
```

Read more on installation and configuration of the `terraform-docs` tool here:
<https://terraform-docs.io/user-guide/>
