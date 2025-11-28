resource "null_resource" "package_xls_to_markdown_task" {
  triggers = {
    always_run = timestamp()
  }
  provisioner "local-exec" {
    working_dir = "${path.module}/../../../ai-processors"
    command = <<EOF
      chmod +x scripts/package_lambda.sh
      ./scripts/package_lambda.sh xls_to_markdown_task --no-zip
    EOF
    environment = {
      ENVIRONMENT = var.environment
    }
  }
}

data "archive_file" "xls_to_markdown_task_zip" {
  type        = "zip"
  source_dir  = "${path.module}/../../../ai-processors/dist/xls_to_markdown_task_package"
  output_path = "${path.module}/../../../ai-processors/dist/xls_to_markdown_task.zip"
  depends_on  = [null_resource.package_xls_to_markdown_task]
}


###############################################################################
# IAM: Role + Inline Policy (logs, S3, DynamoDB)
###############################################################################

data "aws_iam_policy_document" "xls_to_markdown_task_lambda_trust" {
  statement {
    effect = "Allow"
    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
    actions = ["sts:AssumeRole"]
  }
}

resource "aws_iam_role" "xls_to_markdown_task_lambda_exec" {
  name               = "${var.environment}-${var.name}-xls-to-markdown-lambda-exec-role"
  assume_role_policy = data.aws_iam_policy_document.xls_to_markdown_task_lambda_trust.json
}

data "aws_iam_policy_document" "xls_to_markdown_task_lambda_inline" {
  statement {
    effect = "Allow"
    actions = [
      "logs:CreateLogGroup",
      "logs:CreateLogStream",
      "logs:PutLogEvents"
    ]
    resources = ["*"]
  }

  statement {
    effect = "Allow"
    actions = [
      "s3:GetObject",
      "s3:PutObject",
      "s3:ListBucket"
    ]
    resources = [
      "arn:aws:s3:::${var.bucket_name}",
      "arn:aws:s3:::${var.bucket_name}/*"
    ]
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

resource "aws_iam_role_policy" "xls_to_markdown_lambda_policy" {
  name   = "${var.environment}-${var.name}-lambda-inline-policy-xls-to-markdown-task"
  role   = aws_iam_role.xls_to_markdown_task_lambda_exec.id
  policy = data.aws_iam_policy_document.xls_to_markdown_task_lambda_inline.json
}

###############################################################################
# CloudWatch Log Group
###############################################################################

resource "aws_cloudwatch_log_group" "xls_to_markdown_task" {
  name              = "/aws/lambda/${var.environment}-${var.name}-xls-to-markdown-task"
  retention_in_days = 7
}

###############################################################################
# Lambda Function: xls-to-markdown-task
###############################################################################

resource "aws_lambda_function" "xls_to_markdown_task" {
  function_name = "${var.environment}-${var.name}-xls-to-markdown-task"
  description   = "Converts Excel (XLS/XLSX) files to markdown with intelligent header detection"
  role          = aws_iam_role.xls_to_markdown_task_lambda_exec.arn
  handler       = "src.lambdas.xls_to_markdown_task.handler.lambda_handler"
  runtime       = "python3.13"
  layers = [
    aws_lambda_layer_version.textractor_layer.arn
   ]

  filename         = data.archive_file.xls_to_markdown_task_zip.output_path
  source_code_hash = data.archive_file.xls_to_markdown_task_zip.output_base64sha256

  timeout     = 120
  memory_size = 1024

  environment {
    variables = local.xls_to_markdown_lambda_env
  }

  architectures = ["x86_64"]

  depends_on = [
    aws_cloudwatch_log_group.xls_to_markdown_task,
    aws_iam_role_policy.xls_to_markdown_lambda_policy,
    null_resource.package_xls_to_markdown_task
  ]
}
