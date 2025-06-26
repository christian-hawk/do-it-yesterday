data "aws_ssoadmin_instances" "this" {
  provider = aws.main
}

data "aws_caller_identity" "current" {
  provider = aws.main
}

data "aws_region" "current" {
  provider = aws.main
}

data "aws_ssoadmin_application" "aws_client_vpn_saml_application" {
  provider = aws.main
  
  count = var.aws_client_vpn_saml_application_arn != "" ? 1 : 0
  application_arn = var.aws_client_vpn_saml_application_arn

  lifecycle {
    prevent_destroy = true
  }
}

data "aws_ssoadmin_application" "aws_client_vpn_portal_saml_application" {
  provider = aws.main
  
  count = var.aws_client_vpn_portal_saml_application_arn != "" ? 1 : 0
  application_arn = var.aws_client_vpn_portal_saml_application_arn

  lifecycle {
    prevent_destroy = true
  }
}

locals {
  vpn_internal_app_id = length(data.aws_ssoadmin_application.aws_client_vpn_saml_application) > 0 ? split("apl-", data.aws_ssoadmin_application.aws_client_vpn_saml_application[0].id)[1] : ""
  vpn_metadata_suffix = local.vpn_internal_app_id != "" ? base64encode("${data.aws_caller_identity.current.account_id}_ins-${local.vpn_internal_app_id}") : ""
  vpn_saml_metadata_url = local.vpn_metadata_suffix != "" ? "https://portal.sso.${data.aws_region.current.name}.amazonaws.com/saml/metadata/${local.vpn_metadata_suffix}" : ""

  portal_internal_app_id = length(data.aws_ssoadmin_application.aws_client_vpn_portal_saml_application) > 0 ? split("apl-", data.aws_ssoadmin_application.aws_client_vpn_portal_saml_application[0].id)[1] : ""
  portal_metadata_suffix = local.portal_internal_app_id != "" ? base64encode("${data.aws_caller_identity.current.account_id}_ins-${local.portal_internal_app_id}") : ""
  portal_saml_metadata_url = local.portal_metadata_suffix != "" ? "https://portal.sso.${data.aws_region.current.name}.amazonaws.com/saml/metadata/${local.portal_metadata_suffix}" : ""
}

data "http" "vpn_saml_metadata" {
  url = local.vpn_saml_metadata_url
}

data "http" "portal_saml_metadata" {
  url = local.portal_saml_metadata_url
}

resource "aws_identitystore_group" "this" {
  provider = aws.main

  display_name      = "${var.environment}-${var.name}-vpn"
  description       = "Allow VPN access to the ${var.environment}-${var.name} AWS Client VPN"
  identity_store_id = tolist(data.aws_ssoadmin_instances.this.identity_store_ids)[0]
}
resource "aws_ssoadmin_application_assignment" "vpn_group_assignment" {
  provider = aws.main

  application_arn = data.aws_ssoadmin_application.aws_client_vpn_saml_application.id
  principal_id    = aws_identitystore_group.this.group_id
  principal_type  = "GROUP"
}

resource "aws_ssoadmin_application_assignment" "vpn_portal_group_assignment" {
  provider = aws.main

  application_arn = data.aws_ssoadmin_application.aws_client_vpn_portal_saml_application.id
  principal_id    = aws_identitystore_group.this.group_id
  principal_type  = "GROUP"
}

resource "aws_iam_saml_provider" "vpn_provider" {
  name                   = "aws-client-vpn"
  saml_metadata_document = data.http.vpn_saml_metadata.response_body
}

resource "aws_iam_saml_provider" "portal_provider" {
  name                   = "aws-client-vpn-selfservice-portal"
  saml_metadata_document = data.http.portal_saml_metadata.response_body
}

resource "aws_ec2_client_vpn_endpoint" "vpn" {
  description            = "${var.environment}-${var.name}-vpn"
  server_certificate_arn = var.vpn_server_acm_certificate_arn
  vpc_id = var.vpc_id
  client_cidr_block      = var.client_cidr
  security_group_ids = [ var.security_group_id ]
  self_service_portal = "enabled"
  authentication_options {
    type                       = "federated-authentication"
    saml_provider_arn          = aws_iam_saml_provider.vpn_provider.arn
    self_service_saml_provider_arn = aws_iam_saml_provider.portal_provider.arn
  }

  connection_log_options {
    enabled = false
  }

  dns_servers = ["8.8.8.8", "8.8.4.4"]
  split_tunnel = true
  transport_protocol = "udp"

  tags = merge({
    "Name" = "${var.environment}-${var.name}-vpn"
  }, var.additional_tags)


}

resource "aws_ec2_client_vpn_network_association" "subnet_attach" {
  client_vpn_endpoint_id = aws_ec2_client_vpn_endpoint.vpn.id
  subnet_id              = var.subnet_id
}

resource "aws_ec2_client_vpn_authorization_rule" "group_auth" {
  client_vpn_endpoint_id = aws_ec2_client_vpn_endpoint.vpn.id
  target_network_cidr    = var.target_network_cidr
  access_group_id        = aws_identitystore_group.this.group_id
  description            = "Allow access to authorized group"
}