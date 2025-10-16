output "ocr_task_arn" {
  value = aws_lambda_function.ocr_task.arn
}

output "llm_task_arn" {
  value = aws_lambda_function.llm_task.arn
}

output "persistence_task_arn" {
  value = aws_lambda_function.persistence_task.arn
}

output "webhook_task_arn" {
  value = aws_lambda_function.webhook_task.arn
}

output "api_handler_function_url" {
  value = aws_lambda_function_url.api_handler.function_url
}

output "api_handler_invoker_role_arn" {
  value       = var.enable_api_auth ? aws_iam_role.api_handler_url_invoker[0].arn : null
  description = "Role to assume to call the Function URL (only when AWS_IAM auth is enabled)."
}