data "aws_caller_identity" "current" {}

resource "aws_ses_domain_identity" "ses_domain" {
  domain = var.domain
}

resource "aws_ses_domain_dkim" "ses_dkim" {
  domain = aws_ses_domain_identity.ses_domain.domain
}

resource "aws_ses_domain_mail_from" "mail_from" {
  domain           = aws_ses_domain_identity.ses_domain.domain
  mail_from_domain = "mail.${var.domain}"
}

resource "aws_route53_record" "mail_from_mx" {
  provider = aws.main

  zone_id = var.route53_zone_id
  name    = aws_ses_domain_mail_from.mail_from.mail_from_domain
  type    = "MX"
  ttl     = 300
  records = ["10 feedback-smtp.eu-central-1.amazonses.com"]
}

resource "aws_route53_record" "mail_from_spf" {
  provider = aws.main

  zone_id = var.route53_zone_id
  name    = aws_ses_domain_mail_from.mail_from.mail_from_domain
  type    = "TXT"
  ttl     = 300
  records = ["v=spf1 include:amazonses.com -all"]
}

resource "aws_route53_record" "dkim" {
  provider = aws.main

  count   = 3
  zone_id = var.route53_zone_id
  name    = "${element(aws_ses_domain_dkim.ses_dkim.dkim_tokens, count.index)}._domainkey.${var.domain}"
  type    = "CNAME"
  ttl     = 300
  records = ["${element(aws_ses_domain_dkim.ses_dkim.dkim_tokens, count.index)}.dkim.amazonses.com"]
}

resource "aws_route53_record" "spf" {
  provider = aws.main

  zone_id = var.route53_zone_id
  name    = var.domain
  type    = "TXT"
  ttl     = 300
  records = ["v=spf1 include:amazonses.com -all"]
}

resource "aws_route53_record" "dmarc" {
  provider = aws.main

  zone_id = var.route53_zone_id
  name    = "_dmarc.${var.domain}"
  type    = "TXT"
  ttl     = 300
  records = ["v=DMARC1; p=none; rua=mailto:dmarc-reports@${var.domain}"]
}

resource "aws_iam_user" "ses_smtp_user" {
  name = "${var.environment}-${var.name}-ses-smtp-user"
  tags = var.additional_tags
}

resource "aws_iam_user_policy_attachment" "ses_smtp_user_policy" {
  user       = aws_iam_user.ses_smtp_user.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonSESFullAccess"
}

resource "aws_iam_access_key" "smtp_user_key" {
  user = aws_iam_user.ses_smtp_user.name
}

resource "aws_secretsmanager_secret" "smtp_credentials" {
  name                      = "${var.environment}-${var.name}-ses-smtp-credentials"
  description               = "AWS secret store for ${var.environment} environment SMTP User"
  recovery_window_in_days   = 7

  tags = merge({
    "Name" = "${var.environment}-${var.name}-ses-smtp-credentials"
  }, var.additional_tags)


}

resource "aws_secretsmanager_secret_version" "smtp_credentials_version" {
  secret_id     = aws_secretsmanager_secret.smtp_credentials.id
  secret_string = jsonencode({
    SMTP_USERNAME = aws_iam_access_key.smtp_user_key.id
    SMTP_PASSWORD = aws_iam_access_key.smtp_user_key.ses_smtp_password_v4
  })
  
}

resource "aws_secretsmanager_secret_policy" "smtp_credentials_policy" {
    secret_arn = aws_secretsmanager_secret.smtp_credentials.arn
    policy     = jsonencode({
    "Version" : "2012-10-17",
    "Statement" : [
      {
        "Effect" : "Allow",
        "Principal" : {
          "AWS" : "arn:aws:iam::${data.aws_caller_identity.current.id}:root"
        },
        "Action" : "secretsmanager:GetSecretValue",
        "Resource" : "*"
      }
    ]
  })
  
}
