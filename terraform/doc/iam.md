# Terraform Module: IAM

This Terraform module allows you to create IAM identity provide, iam role necessary for Github Actions to connect to AWS. As well it configures password policy.

## Usage
```terraform
module "iam" {
  source = "../../modules/iam"

  minimum_password_length = 12
  openid_url              = "https://token.actions.githubusercontent.com"
  openid_audience_id      = "sts.amazonaws.com"
  open_id_thumbprint      = "d89e3bd43d5d909b47a18977aa9d5ce36cee184c"
  OIDC_audience           = "sts.amazonaws.com"
  github_org              = "org_name"
  github_repo_name        = "repo_name"
}
```