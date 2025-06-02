output "db_name" {
  value = var.db_name
}

output "rds_endpoint" {
  value = aws_db_instance.this.endpoint
}

output "arn" {
  value = aws_db_instance.this.arn
}

output "identifier" {
  value = aws_db_instance.this.identifier
}

output "rds_address" {
  value = split(":", aws_db_instance.this.endpoint)[0]
}
