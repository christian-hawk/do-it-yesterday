resource "null_resource" "package_ocr_task" {
  triggers = {
    always_run = timestamp()
  }
  provisioner "local-exec" {
    working_dir = "${path.module}/../../../ai-processors"
    command = <<EOF
      chmod +x scripts/package_lambda.sh
      ./scripts/package_lambda.sh ocr_task --no-zip
    EOF
    environment = {
      ENVIRONMENT = var.environment
    }
  }
}

data "archive_file" "ocr_task_zip" {
  type        = "zip"
  source_dir  = "${path.module}/../../../ai-processors/dist/ocr_task_package"
  output_path = "${path.module}/../../../ai-processors/dist/ocr_task.zip"
  depends_on  = [null_resource.package_ocr_task]
}


###############################################################################
# IAM: Role + Inline Policy (logs, S3, DynamoDB, Textract)
###############################################################################

data "aws_iam_policy_document" "ocr_lambda_trust" {
  statement {
    effect = "Allow"
    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
    actions = ["sts:AssumeRole"]
  }
}

resource "aws_iam_role" "ocr_lambda_exec" {
  name               = "${var.environment}-${var.name}-ocr-lambda-exec-role"
  assume_role_policy = data.aws_iam_policy_document.ocr_lambda_trust.json
}

data "aws_iam_policy_document" "ocr_lambda_inline" {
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

resource "aws_iam_role_policy" "ocr_lambda_policy" {
  name   = "${var.environment}-${var.name}-lambda-inline-policy-ocr-task"
  role   = aws_iam_role.ocr_lambda_exec.id
  policy = data.aws_iam_policy_document.ocr_lambda_inline.json
}

###############################################################################
# CloudWatch Log Group
###############################################################################

resource "aws_cloudwatch_log_group" "ocr_task" {
  name              = "/aws/lambda/${var.environment}-${var.name}-ocr-task"
  retention_in_days = 7
}

###############################################################################
# Lambda Function: ocr-task
###############################################################################

# Ensure you have built dist/ocr_task.zip before apply.
resource "aws_lambda_function" "ocr_task" {
  function_name = "${var.environment}-${var.name}-ocr-task"
  description   = "OCR task for Amazon Textract"
  role          = aws_iam_role.ocr_lambda_exec.arn
  handler       = "src.lambdas.ocr_task.handler.lambda_handler"
  runtime       = "python3.13"
  layers = [ 
    aws_lambda_layer_version.textractor_layer.arn
   ]

  filename      = data.archive_file.ocr_task_zip.output_path
  source_code_hash = data.archive_file.ocr_task_zip.output_base64sha256

  timeout     = 300
  memory_size = 512

  environment {
    variables = local.ocr_lambda_env
  }

  architectures = ["x86_64"]

  depends_on = [
    aws_cloudwatch_log_group.ocr_task,
    aws_iam_role_policy.ocr_lambda_policy,
    null_resource.package_ocr_task
  ]
}