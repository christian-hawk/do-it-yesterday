output "security_group_info" {
  description = "Information about the created security groups"
  value = { for sg_key, sg_value in aws_security_group.sg : sg_key => {
    id   = sg_value.id,
    name = sg_value.name
  } }
}