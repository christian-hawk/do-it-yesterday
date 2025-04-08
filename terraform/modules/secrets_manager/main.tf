resource "aws_secretsmanager_secret" "this" {
  name                    = "${var.environment}-${var.name}-secret-manager"
  description             = "AWS secret store for ${var.environment} environment"
  recovery_window_in_days = var.recovery_window_in_days

  tags = merge({
    "Name" = "${var.environment}-${var.name}-secret-manager"
  }, var.additional_tags)

  lifecycle {
    prevent_destroy = true
  }
}

resource "aws_secretsmanager_secret_policy" "this" {
  secret_arn = aws_secretsmanager_secret.this.arn
  policy     = var.policy

  depends_on = [aws_secretsmanager_secret.this]
}
