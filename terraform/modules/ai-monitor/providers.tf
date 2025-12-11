provider "aws" {
  alias  = "main"
  region = "us-east-1"

  assume_role {
    role_arn = "arn:aws:iam::346729968912:role/route53-crossaccount-role"
  }
}
