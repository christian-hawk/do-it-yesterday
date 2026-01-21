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

output "ocr_llm_state_machine_arn" {
  value       = aws_sfn_state_machine.ocr_llm_pipeline.arn
  description = "ARN of the PDF parser OCR LLM Step Functions state machine."
}

output "consolidation_state_machine_arn" {
  value       = aws_sfn_state_machine.consolidation_pipeline.arn
  description = "ARN of the PDF parser consolidation Step Functions state machine."
  
}

output "jobs_table_name" {
  value       = aws_dynamodb_table.jobs.name
  description = "DynamoDB table backing the PDF parser jobs."
}

output "lambda_function_names" {
  value = {
    api_handler              = aws_lambda_function.api_handler.function_name
    file_type_detection_task = aws_lambda_function.file_type_detection_task.function_name
    xls_to_markdown_task     = aws_lambda_function.xls_to_markdown_task.function_name
    doc_type_validation_task = aws_lambda_function.doc_type_validation_task.function_name
    ocr_task                 = aws_lambda_function.ocr_task.function_name
    llm_task                 = aws_lambda_function.llm_task.function_name
    llm_validation_task      = aws_lambda_function.llm_validation_task.function_name
    persistence_task         = aws_lambda_function.persistence_task.function_name
    webhook_task             = aws_lambda_function.webhook_task.function_name
  }
  description = "Logical names for all PDF parser Lambdas, keyed by function role."
}

output "lambda_log_group_names" {
  value = [
    for fn_name in [
      aws_lambda_function.file_type_detection_task.function_name,
      aws_lambda_function.xls_to_markdown_task.function_name,
      aws_lambda_function.doc_type_validation_task.function_name,
      aws_lambda_function.ocr_task.function_name,
      aws_lambda_function.llm_task.function_name,
      aws_lambda_function.llm_validation_task.function_name,
      aws_lambda_function.persistence_task.function_name,
      aws_lambda_function.webhook_task.function_name
    ] : "/aws/lambda/${fn_name}"
  ]
  description = "CloudWatch log group names for all PDF parser task Lambdas (excludes api_handler)."
}
