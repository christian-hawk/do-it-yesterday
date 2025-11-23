resource "null_resource" "package_persistence_task" {
  triggers = {
    always_run = timestamp()
  }
  provisioner "local-exec" {
    working_dir = "${path.module}/../../../ai-processors"
    command = <<EOF
      chmod +x scripts/package_lambda.sh
      ./scripts/package_lambda.sh persistence_task --no-zip
    EOF
    environment = {
      ENVIRONMENT = var.environment
    }
  }
}

data "archive_file" "persistence_task_zip" {
  type        = "zip"
  source_dir  = "${path.module}/../../../ai-processors/dist/persistence_task_package"
  output_path = "${path.module}/../../../ai-processors/dist/persistence_task.zip"
  depends_on  = [null_resource.package_persistence_task]
}


###############################################################################
# IAM: Role + Inline Policy (logs, S3, DynamoDB, Textract)
###############################################################################

data "aws_iam_policy_document" "persistence_lambda_trust" {
  statement {
    effect = "Allow"
    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
    actions = ["sts:AssumeRole"]
  }
}

resource "aws_iam_role" "persistence_lambda_exec" {
  name               = "${var.environment}-${var.name}-persistence-lambda-exec-role"
  assume_role_policy = data.aws_iam_policy_document.persistence_lambda_trust.json
}

data "aws_iam_policy_document" "persistence_lambda_inline" {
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

  statement {
    effect = "Allow"
    actions = [
      "textract:StartDocumentTextDetection",
      "textract:GetDocumentTextDetection",
      "textract:DetectDocumentText",
      "textract:StartDocumentAnalysis",
      "textract:GetDocumentAnalysis"
    ]
    resources = ["*"]
  }

  statement {
    effect    = "Allow"
    actions   = ["sts:AssumeRole"]
    resources = ["*"]
  }
}

resource "aws_iam_role_policy" "persistence_lambda_policy" {
  name   = "${var.environment}-${var.name}-lambda-inline-policy-persistence-task"
  role   = aws_iam_role.persistence_lambda_exec.id
  policy = data.aws_iam_policy_document.persistence_lambda_inline.json
}

###############################################################################
# CloudWatch Log Group
###############################################################################

resource "aws_cloudwatch_log_group" "persistence_task" {
  name              = "/aws/lambda/${var.environment}-${var.name}-persistence-task"
  retention_in_days = 7
}

###############################################################################
# Lambda Function: persistence-task
###############################################################################

# Ensure you have built dist/persistence_task.zip before apply.
resource "aws_lambda_function" "persistence_task" {
  function_name = "${var.environment}-${var.name}-persistence-task"
  description   = "persistence task for Amazon Textract"
  role          = aws_iam_role.persistence_lambda_exec.arn
  handler       = "src.lambdas.persistence_task.handler.lambda_handler"
  runtime       = "python3.13"

  filename      = data.archive_file.persistence_task_zip.output_path
  source_code_hash = data.archive_file.persistence_task_zip.output_base64sha256

  timeout     = 120
  memory_size = 256

  environment {
    variables = local.persistence_lambda_env
  }

  architectures = ["x86_64"]

  depends_on = [
    aws_cloudwatch_log_group.persistence_task,
    aws_iam_role_policy.persistence_lambda_policy,
    null_resource.package_persistence_task
  ]
}