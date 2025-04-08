terraform {
  required_version = ">= 1.0.0"

  backend "s3" {
    region  = "us-east-1"
    bucket  = "qc-tf-state-dev-us-east-1"
    key     = "terraform.tfstate"
    profile = ""
    encrypt = "true"

    dynamodb_table = "qc-tf-state-dev-us-east-1-lock"
  }
}
