### General ###
region      = "eu-central-1"
environment = "dev"
name        = "qc"

additional_tags = {
  "Environment" = "dev"
  "Project"     = "qc"
}

### VPC ###
vpc_cidr           = "172.20.0.0/16"
availability_zones = ["eu-central-1a", "eu-central-1b", "eu-central-1c"]
private_subnets    = ["172.20.0.0/23", "172.20.2.0/23", "172.20.4.0/23"]
public_subnets     = ["172.20.6.0/23", "172.20.8.0/23", "172.20.10.0/23"]
nat_ha             = false


### VPN ###
enable_vpn                                    = false  # Disabled until SSO applications are recreated
aws_client_vpn_portal_saml_application_arn    = "arn:aws:sso::346729968912:application/ssoins-7223e28fee6e8bca/apl-69ecc0e0ce47a0c1"
aws_client_vpn_saml_application_arn           = "arn:aws:sso::346729968912:application/ssoins-7223e28fee6e8bca/apl-a68791de9e208239"

vpn_clients_cidr_block = "10.0.0.0/16"