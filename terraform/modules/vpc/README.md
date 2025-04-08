# Terraform Module: AWS VPC

This module provisions an AWS Virtual Private Cloud (VPC) with associated public and private subnets spanning multiple availability zones. An Internet Gateway, NAT gateway is also created, ensuring that resources within the public subnets have the capability to access the internet.

## Features

- Creates a VPC based on the provided CIDR block.
- Creates subents, route tables, route table associations.
- Sets up an Internet Gateway and associates it with the VPC, allowing public-facing subnets to access the internet.
- Sets up an NAT Gateway which will be used for private subnets as door to internet. Optionaly HA.
- Provisions public and private subnets across all available AWS Availability Zones in the region.
- Defines route tables for both public and private subnets. Public subnets are routed to the Internet Gateway.
- creates custom ACLs.

## Usage
```terraform
module "vpc" {
  source                = "../../modules/vpc"

  vpc_cidr              = "172.16.0.0/16"
  private_subnets       = ["172.16.0.0/23", "172.16.2.0/23", "172.16.4.0/23"]
  public_subnets        = ["172.16.6.0/23", "172.16.8.0/23", "172.16.10.0/23"]
  availability_zones    = ["eu-central-1a", "eu-central-1b", "eu-central-1c"]
  region                = "eu-central-1"
  environment           = "development"
  name                 = "project_name"
  nat_ha                = true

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
| [aws_eip.nat](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/eip) | resource |
| [aws_internet_gateway.default](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/internet_gateway) | resource |
| [aws_nat_gateway.default](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/nat_gateway) | resource |
| [aws_network_acl.this](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/network_acl) | resource |
| [aws_route.nat_gateway](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/route) | resource |
| [aws_route_table.private](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/route_table) | resource |
| [aws_route_table.public](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/route_table) | resource |
| [aws_route_table_association.private](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/route_table_association) | resource |
| [aws_route_table_association.public](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/route_table_association) | resource |
| [aws_subnet.private_subnets](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/subnet) | resource |
| [aws_subnet.public_subnets](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/subnet) | resource |
| [aws_vpc.default](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/vpc) | resource |
| [aws_availability_zones.available](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/data-sources/availability_zones) | data source |

## Inputs

| Name | Description | Type | Default | Required |
|------|-------------|------|---------|:--------:|
| <a name="input_additional_tags"></a> [additional\_tags](#input\_additional\_tags) | Additional tags to add to all resources | `map(string)` | `{}` | no |
| <a name="input_availability_zones"></a> [availability\_zones](#input\_availability\_zones) | List of availability zones in the region | `list(string)` | n/a | yes |
| <a name="input_environment"></a> [environment](#input\_environment) | Environment name | `string` | n/a | yes |
| <a name="input_name"></a> [name](#input\_name) | Name of the project | `string` | n/a | yes |
| <a name="input_nat_ha"></a> [nat\_ha](#input\_nat\_ha) | Enable high availability for NAT gateways | `bool` | `false` | no |
| <a name="input_private_subnets"></a> [private\_subnets](#input\_private\_subnets) | List of private subnets | `list(string)` | n/a | yes |
| <a name="input_public_subnets"></a> [public\_subnets](#input\_public\_subnets) | List of public subnets | `list(string)` | n/a | yes |
| <a name="input_region"></a> [region](#input\_region) | The AWS region | `string` | n/a | yes |
| <a name="input_vpc_cidr"></a> [vpc\_cidr](#input\_vpc\_cidr) | CIDR VPC Block | `string` | n/a | yes |

## Outputs

| Name | Description |
|------|-------------|
| <a name="output_subnet_ids_private"></a> [subnet\_ids\_private](#output\_subnet\_ids\_private) | n/a |
| <a name="output_subnet_ids_public"></a> [subnet\_ids\_public](#output\_subnet\_ids\_public) | n/a |
| <a name="output_vpc_id"></a> [vpc\_id](#output\_vpc\_id) | n/a |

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
