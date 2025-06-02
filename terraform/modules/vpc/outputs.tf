output "vpc_id" {
  value = aws_vpc.default.id
}

output "subnet_ids_private" {
  value = aws_subnet.private_subnets[*].id
}

output "subnet_ids_public" {
  value = aws_subnet.public_subnets[*].id
}

output "nat_eip_allocation_ids" {
  description = "List of NAT EIP allocation IDs"
  value       = [for eip in aws_eip.nat : eip.id]
}

output "nat_gateway_ids" {
  description = "List of NAT Gateway IDs"
  value       = [for gw in aws_nat_gateway.default : gw.id]
}