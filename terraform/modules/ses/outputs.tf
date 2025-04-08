output "ses_identity_arn" {
  description = "The ARN of the SES domain identity"
  value       = aws_ses_domain_identity.ses_domain.arn
}

output "mail_from_domain" {
  description = "The custom MAIL FROM domain"
  value       = aws_ses_domain_mail_from.mail_from.mail_from_domain
}

output "smtp_secret_arn" {
  description = "The ARN of the SMTP credentials stored in Secrets Manager"
  value       = aws_secretsmanager_secret.smtp_credentials.arn
  sensitive   = true
}

output "smtp_secret_id" {
  description = "The ID of the SMTP credentials stored in Secrets Manager"
  value       = aws_secretsmanager_secret.smtp_credentials.id
  sensitive   = true
}