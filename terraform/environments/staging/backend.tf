terraform {
  required_version = ">= 1.0.0"

  backend "s3" {
    region  = "eu-central-1"
    bucket  = "qc-tf-state-staging-eu-central-1-6eb88532"
    key     = "terraform.tfstate"
    profile = ""
    encrypt = "true"

    dynamodb_table = "qc-tf-state-staging-eu-central-1-6eb88532-lock"
  }
}
