locals {
  ocr_lambda_env = {
    JOBS_TABLE_NAME   = aws_dynamodb_table.jobs.name
    BUCKET_NAME       = var.bucket_name
    LOG_LEVEL         = var.lambda_log_level
  }

  persistence_lambda_env = {
    JOBS_TABLE_NAME   = aws_dynamodb_table.jobs.name
    BUCKET_NAME       = var.bucket_name
    LOG_LEVEL         = var.lambda_log_level
  }

  webhook_lambda_env = {
    JOBS_TABLE_NAME   = aws_dynamodb_table.jobs.name
    BUCKET_NAME       = var.bucket_name
    LOG_LEVEL         = var.lambda_log_level
  }

  llm_lambda_env = {
    JOBS_TABLE_NAME   = aws_dynamodb_table.jobs.name
    BUCKET_NAME       = var.bucket_name
    LOG_LEVEL         = var.lambda_log_level
    GEMINI_API_KEY    = var.gemini_api_key
  }

  llm_validation_lambda_env = {
    JOBS_TABLE_NAME   = aws_dynamodb_table.jobs.name
    BUCKET_NAME       = var.bucket_name
    LOG_LEVEL         = var.lambda_log_level
    GEMINI_API_KEY    = var.gemini_api_key
  }

  doc_type_validation_lambda_env = {
    JOBS_TABLE_NAME   = aws_dynamodb_table.jobs.name
    BUCKET_NAME       = var.bucket_name
    LOG_LEVEL         = var.lambda_log_level
    GEMINI_API_KEY    = var.gemini_api_key
  }

  file_type_detection_lambda_env = {
    JOBS_TABLE_NAME   = aws_dynamodb_table.jobs.name
    BUCKET_NAME       = var.bucket_name
    LOG_LEVEL         = var.lambda_log_level
  }

  xls_to_markdown_lambda_env = {
    JOBS_TABLE_NAME   = aws_dynamodb_table.jobs.name
    BUCKET_NAME       = var.bucket_name
    LOG_LEVEL         = var.lambda_log_level
  }

  api_handler_lambda_env = {
    EXTRACTION_STATE_MACHINE_ARN            = aws_sfn_state_machine.ocr_llm_pipeline.arn
    CONSOLIDATION_STATE_MACHINE_ARN         = aws_sfn_state_machine.consolidation_pipeline.arn
    JOBS_TABLE_NAME                         = aws_dynamodb_table.jobs.name
    BUCKET_NAME                             = var.bucket_name
    LOG_LEVEL                               = var.lambda_log_level
  }

}