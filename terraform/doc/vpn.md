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
    - aws_client_vpn_saml_application_arn    
    - aws_client_vpn_portal_saml_application_arn    
3. Deploy the VPN module 


#### Step 7: Assign SSO users to the VPN
1. Identify the group created by the VPN module in Identity Center e.g., `env-app-vpn`. 
2. Add allowed Users to the group as needed.

#### Step 8: Optional. Properly configure the Client VPN SelfService Portal Application
1. Get the VPN endpoint self-service portal for the AWS Console where the VPN is deployed
2. Edit the setting of the Client VPN SelfService Portal SAML Application
3. Paste the Portal url into the **Application start URL** field and save the changes.    

