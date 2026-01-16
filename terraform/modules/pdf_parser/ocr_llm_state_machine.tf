locals {
  ocr_llm_state_machine_name              = "${var.environment}-${var.name}-ocr-llm-sfn"
  ocr_llm_step_functions_role_name        = "${var.environment}-${var.name}-ocr-llm-sfn-role"
  ocr_llm_definition_template             = "ocr_llm_state_machine.json.tpl"
  ocr_llm_step_functions_managed_policies = []
}



data "aws_iam_policy_document" "ocr_llm_sfn_trust" {
  statement {
    effect = "Allow"
    principals {
      type        = "Service"
      identifiers = ["states.amazonaws.com"]
    }
    actions = ["sts:AssumeRole"]
  }
}

resource "aws_iam_role" "ocr_llm_step_functions" {
  name               = local.ocr_llm_step_functions_role_name
  assume_role_policy = data.aws_iam_policy_document.ocr_llm_sfn_trust.json
  tags               = try(var.additional_tags, null) != null ? merge(var.additional_tags, { Name = local.ocr_llm_step_functions_role_name }) : { Name = local.ocr_llm_step_functions_role_name }
}

resource "aws_iam_role_policy_attachment" "ocr_llm_sfn_managed" {
  for_each   = toset(local.ocr_llm_step_functions_managed_policies)
  role       = aws_iam_role.ocr_llm_step_functions.name
  policy_arn = each.value
}

resource "aws_cloudwatch_log_group" "ocr_llm_state_machine" {
  name              = "/aws/states/${local.ocr_llm_state_machine_name}"
  retention_in_days = 7
}

resource "aws_sfn_state_machine" "ocr_llm_pipeline" {
  name     = local.ocr_llm_state_machine_name
  role_arn = aws_iam_role.ocr_llm_step_functions.arn

  definition = templatefile("${path.module}/${local.ocr_llm_definition_template}", {
    file_type_detection_lambda_arn = aws_lambda_function.file_type_detection_task.arn
    xls_to_markdown_lambda_arn     = aws_lambda_function.xls_to_markdown_task.arn
    doc_type_validation_lambda_arn = aws_lambda_function.doc_type_validation_task.arn
    ocr_lambda_arn                 = aws_lambda_function.ocr_task.arn
    llm_lambda_arn                 = aws_lambda_function.llm_task.arn
    llm_validation_lambda_arn      = aws_lambda_function.llm_validation_task.arn
    persistence_lambda_arn         = aws_lambda_function.persistence_task.arn
    webhook_lambda_arn             = aws_lambda_function.webhook_task.arn
  })

  logging_configuration {
    log_destination        = "${aws_cloudwatch_log_group.ocr_llm_state_machine.arn}:*"
    include_execution_data = true
    level                  = "ALL"
  }

  tags = merge(var.additional_tags, { Name = local.ocr_llm_state_machine_name })

  depends_on = [
    aws_cloudwatch_log_group.ocr_llm_state_machine
  ]
}

data "aws_iam_policy_document" "ocr_llm_sfn_invoke_lambda" {
  statement {
    effect = "Allow"
    actions = [
      "lambda:InvokeFunction",
      "lambda:InvokeAsync"
    ]
    resources = [
      aws_lambda_function.file_type_detection_task.arn,
      aws_lambda_function.xls_to_markdown_task.arn,
      aws_lambda_function.doc_type_validation_task.arn,
      aws_lambda_function.ocr_task.arn,
      aws_lambda_function.llm_task.arn,
      aws_lambda_function.llm_validation_task.arn,
      aws_lambda_function.persistence_task.arn,
      aws_lambda_function.webhook_task.arn
    ]
  }

  statement {
    effect = "Allow"
    actions = [
      "logs:CreateLogDelivery",
      "logs:GetLogDelivery",
      "logs:UpdateLogDelivery",
      "logs:DeleteLogDelivery",
      "logs:ListLogDeliveries",
      "logs:PutLogEvents",
      "logs:CreateLogStream",
      "logs:DescribeLogGroups",
      "logs:DescribeLogStreams",
      "logs:PutResourcePolicy",
      "logs:DescribeResourcePolicies"
    ]
    resources = ["*"]
  }

  statement {
    effect = "Allow"
    actions = [
      "dynamodb:PutItem",
      "dynamodb:UpdateItem",
      "dynamodb:GetItem",
      "dynamodb:Query",
      "dynamodb:DescribeTable"
    ]
    resources = [
      "${aws_dynamodb_table.jobs.arn}"
    ]
  }

}

resource "aws_iam_role_policy" "ocr_llm_sfn_invoke_lambda" {
  name   = "${local.ocr_llm_state_machine_name}-invoke-lambda"
  role   = aws_iam_role.ocr_llm_step_functions.id
  policy = data.aws_iam_policy_document.ocr_llm_sfn_invoke_lambda.json
}
