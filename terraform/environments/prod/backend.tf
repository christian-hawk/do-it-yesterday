terraform {
  required_version = ">= 1.0.0"

  backend "s3" {
    region  = "eu-central-1"
    bucket  = "qc-tf-state-prod-eu-central-1-847a38e7"
    key     = "terraform.tfstate"
    profile = ""
    encrypt = "true"

    dynamodb_table = "qc-tf-state-prod-eu-central-1-847a38e7-lock"
  }
}
