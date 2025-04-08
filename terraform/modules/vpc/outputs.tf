output "vpc_id" {
  value = aws_vpc.default.id
}

output "subnet_ids_private" {
  value = aws_subnet.private_subnets[*].id
}

output "subnet_ids_public" {
  value = aws_subnet.public_subnets[*].id
}