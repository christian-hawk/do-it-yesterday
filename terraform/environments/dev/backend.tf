terraform {
  required_version = ">= 1.0.0"

  backend "s3" {
    region  = "eu-central-1"
    bucket  = "qc-tf-state-dev-eu-central-1-93841289"
    key     = "terraform.tfstate"
    profile = ""
    encrypt = "true"

    dynamodb_table = "qc-tf-state-dev-eu-central-1-93841289-lock"
  }
}
