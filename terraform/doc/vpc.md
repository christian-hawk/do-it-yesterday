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
