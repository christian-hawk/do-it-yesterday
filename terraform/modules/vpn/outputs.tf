output "vpn_endpoint_id" {
  description = "The ID of the VPN endpoint."
  value       = aws_ec2_client_vpn_endpoint.vpn.id
}