output "bastion_instance_id" {
  description = "The ID of the bastion EC2 instance."
  value       = aws_instance.bastion.id
}

output "bastion_eip_allocation_id" {
  description = "The allocation ID of the bastion EIP."
  value       = aws_eip.bastion_eip.id
}