terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = ">= 3.0, < 6.0"
    }
  }
}

provider "aws" {
  region = var.region
}