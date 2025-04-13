# Terraform Module: AWS Client VPN

This Terraform module provisions an [AWS Client VPN endpoint](https://docs.aws.amazon.com/vpn/latest/clientvpn-admin/what-is.html) using federated authentication via AWS IAM Identity Center (formerly AWS SSO), and supports self-service portal, SAML authentication, and secure connectivity for private networks.

## Usage

```hcl
module "vpn" {
  source = "../../modules/vpn"

  environment = "development"
  name        = "project-name"

  vpn_server_acm_certificate_arn = "arn:aws:acm:us-east-1:123456789012:certificate/abcde123-4567-890a-bcde-1234567890ab"

  vpc_id         = "vpc-0123456789abcdef0"
  subnet_id      = "subnet-0123456789abcdef0"
  security_group_id = "sg-0123456789abcdef0"

  target_network_cidr = "10.0.0.0/16"
  client_cidr         = "10.250.0.0/22"

  aws_client_vpn_portal_saml_application_arn = "arn:aws:sso::123456789012:application/ssoins-abcde12345/apl-portalid"
  aws_client_vpn_saml_application_arn        = "arn:aws:sso::123456789012:application/ssoins-abcde12345/apl-vpnappid"

  additional_tags = {
    "Environment" = "dev"
    "Project"     = "project-name"
  }
}
```
## Features

- Creates an AWS Client VPN endpoint
- Attaches to a private subnet in your VPC
- Authenticates users using SAML via IAM Identity Center
- Configures a self-service portal
- Supports fine-grained authorization rules
- Tags all resources with `environment`, `name`, and any `additional_tags`

## Prerequisites

Before deploying the VPN, The Identity Center SAML aplications for the VPN endpoint and the self-service portal need to be created manually from the AWS Web Console as there is simply no AWS API support for automating this task.

#### Step 1: Open IAM Identity Center in the Org root account
1. Sign in to the [AWS Console](https://teammateai.awsapps.com/start/#/?tab=accounts/).
2. Navigate to **IAM Identity Center** from the Services menu.
3. Go to **Applications** from the left-hand menu.

---

#### Step 2: Create the Client VPN SAML Application
1. Click **Add application**.
2. Choose **I have an application I want to set up**.
3. Choose **SAML 2.0**.
4. Click **Next**
5. Set a name, e.g., `env-app-vpn`.
6. Scrolll down to **Application Metadata**.
7. Set **Application ACS URL** to **http://127.0.0.1:35001**
8. Set **Application SAML audience** to **urn:amazon:webservices:clientvpn**
8. Click **Submit**

---

#### Step 3: Edit the attribute mapping for the Client VPN SAML Application
1. Navigate to the SAML Application. And click **Edit attribute mapping** in the **Actions** drop down menu.
2. Configure the following mapping and save the changes

| Attribute   | Maps To             | Format        |
|-------------|---------------------|---------------|
| `Subject`   | `${user:email}`     | `emailAddress`|
| `memberOf`  | `${user:groups}`    | `unspecified` |
| `FirstName` | `${user:givenName}` | `unspecified` |
| `LastName`  | `${user:familyName}`| `unspecified` |
| `Name`      | `${user:email}`     | `unspecified` |

---

#### Step 4: Create the Client VPN SelfService Portal Application
1. Repeat the actions from Step #2 except for the following
2. Set a name, e.g., `env-app-vpn-portal`.
3. Set **Application ACS URL** to **https://self-service.clientvpn.amazonaws.com/api/auth/sso/saml**

---

#### Step 5: Edit the attribute mapping for the Client VPN SelfService Portal Application
1. Navigate to the SAML Application. And click **Edit attribute mapping** in the **Actions** drop down menu.
2. Configure the following mapping and save the changes

| Attribute   | Maps To             | Format        |
|-------------|---------------------|---------------|
| `Subject`   | `${user:email}`     | `emailAddress`|
| `memberOf`  | `${user:groups}`    | `unspecified` |
| `FirstName` | `${user:givenName}` | `unspecified` |
| `LastName`  | `${user:familyName}`| `unspecified` |
| `Name`      | `${user:email}`     | `unspecified` |

#### Step 6: Configure the VPN module and deploy
1. Copy the ARN of both SAML applications
2. Set the following Terraform variables accordingly    
    - aws\_client\_vpn\_saml\_application\_arn    
    - aws\_client\_vpn\_portal\_saml\_application\_arn    
3. Deploy the VPN module

#### Step 7: Assign SSO users to the VPN
1. Identify the group created by the VPN module in Identity Center e.g., `env-app-vpn`.
2. Add allowed Users to the group as needed.

#### Step 8: Optional. Properly configure the Client VPN SelfService Portal Application
1. Get the VPN endpoint self-service portal for the AWS Console where the VPN is deployed
2. Edit the setting of the Client VPN SelfService Portal SAML Application
3. Paste the Portal url into the **Application start URL** field and save the changes.    

## Requirements

No requirements.

## Providers

| Name | Version |
|------|---------|
| <a name="provider_aws"></a> [aws](#provider\_aws) | n/a |
| <a name="provider_aws.main"></a> [aws.main](#provider\_aws.main) | n/a |
| <a name="provider_http"></a> [http](#provider\_http) | n/a |

## Modules

No modules.

## Resources

| Name | Type |
|------|------|
| [aws_ec2_client_vpn_authorization_rule.group_auth](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/ec2_client_vpn_authorization_rule) | resource |
| [aws_ec2_client_vpn_endpoint.vpn](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/ec2_client_vpn_endpoint) | resource |
| [aws_ec2_client_vpn_network_association.subnet_attach](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/ec2_client_vpn_network_association) | resource |
| [aws_iam_saml_provider.portal_provider](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/iam_saml_provider) | resource |
| [aws_iam_saml_provider.vpn_provider](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/iam_saml_provider) | resource |
| [aws_identitystore_group.this](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/identitystore_group) | resource |
| [aws_ssoadmin_application_assignment.vpn_group_assignment](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/ssoadmin_application_assignment) | resource |
| [aws_ssoadmin_application_assignment.vpn_portal_group_assignment](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/ssoadmin_application_assignment) | resource |
| [aws_caller_identity.current](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/data-sources/caller_identity) | data source |
| [aws_region.current](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/data-sources/region) | data source |
| [aws_ssoadmin_application.aws_client_vpn_portal_saml_application](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/data-sources/ssoadmin_application) | data source |
| [aws_ssoadmin_application.aws_client_vpn_saml_application](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/data-sources/ssoadmin_application) | data source |
| [aws_ssoadmin_instances.this](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/data-sources/ssoadmin_instances) | data source |
| [http_http.portal_saml_metadata](https://registry.terraform.io/providers/hashicorp/http/latest/docs/data-sources/http) | data source |
| [http_http.vpn_saml_metadata](https://registry.terraform.io/providers/hashicorp/http/latest/docs/data-sources/http) | data source |

## Inputs

| Name | Description | Type | Default | Required |
|------|-------------|------|---------|:--------:|
| <a name="input_additional_tags"></a> [additional\_tags](#input\_additional\_tags) | Additional tags to apply to the ACM certificate. | `map(string)` | `{}` | no |
| <a name="input_aws_client_vpn_portal_saml_application_arn"></a> [aws\_client\_vpn\_portal\_saml\_application\_arn](#input\_aws\_client\_vpn\_portal\_saml\_application\_arn) | The ARN for the AWS client VPN Portal SAML Application in Identity Center | `string` | n/a | yes |
| <a name="input_aws_client_vpn_saml_application_arn"></a> [aws\_client\_vpn\_saml\_application\_arn](#input\_aws\_client\_vpn\_saml\_application\_arn) | The ARN for the AWS client VPN SAML Application in Identity Center | `string` | n/a | yes |
| <a name="input_client_cidr"></a> [client\_cidr](#input\_client\_cidr) | The CIDR used for the VPN clients | `string` | n/a | yes |
| <a name="input_environment"></a> [environment](#input\_environment) | Environment name | `string` | n/a | yes |
| <a name="input_name"></a> [name](#input\_name) | Name of the project | `string` | n/a | yes |
| <a name="input_security_group_id"></a> [security\_group\_id](#input\_security\_group\_id) | Security group to associate the the VPN endpoint | `string` | n/a | yes |
| <a name="input_subnet_id"></a> [subnet\_id](#input\_subnet\_id) | The subnet ID to fr the VPN attachement | `string` | n/a | yes |
| <a name="input_target_network_cidr"></a> [target\_network\_cidr](#input\_target\_network\_cidr) | Target VPN Cidr. Usually same as VPC Cidr | `string` | n/a | yes |
| <a name="input_vpc_id"></a> [vpc\_id](#input\_vpc\_id) | The VPC ID to deploy the VPN in | `string` | n/a | yes |
| <a name="input_vpn_server_acm_certificate_arn"></a> [vpn\_server\_acm\_certificate\_arn](#input\_vpn\_server\_acm\_certificate\_arn) | The ARN for the ACM cert to be used by the vpn endpoint | `string` | n/a | yes |

## Outputs

No outputs.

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
