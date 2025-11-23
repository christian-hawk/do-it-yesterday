resource "null_resource" "package_file_type_detection_task" {
  triggers = {
    always_run = timestamp()
  }
  provisioner "local-exec" {
    working_dir = "${path.module}/../../../ai-processors"
    command = <<EOF
      chmod +x scripts/package_lambda.sh
      ./scripts/package_lambda.sh file_type_detection_task --no-zip
    EOF
    environment = {
      ENVIRONMENT = var.environment
    }
  }
}

data "archive_file" "file_type_detection_task_zip" {
  type        = "zip"
  source_dir  = "${path.module}/../../../ai-processors/dist/file_type_detection_task_package"
  output_path = "${path.module}/../../../ai-processors/dist/file_type_detection_task.zip"
  depends_on  = [null_resource.package_file_type_detection_task]
}


###############################################################################
# IAM: Role + Inline Policy (logs, S3, DynamoDB)
###############################################################################

data "aws_iam_policy_document" "file_type_detection_task_lambda_trust" {
  statement {
    effect = "Allow"
    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
    actions = ["sts:AssumeRole"]
  }
}

resource "aws_iam_role" "file_type_detection_task_lambda_exec" {
  name               = "${var.environment}-${var.name}-file-type-detection-lambda-exec-role"
  assume_role_policy = data.aws_iam_policy_document.file_type_detection_task_lambda_trust.json
}

data "aws_iam_policy_document" "file_type_detection_task_lambda_inline" {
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
      "dynamodb:UpdateItem",
      "dynamodb:GetItem"
    ]
    resources = [
      "${aws_dynamodb_table.jobs.arn}"
    ]
  }

  statement {
    effect    = "Allow"
    actions   = ["sts:AssumeRole"]
    resources = ["*"]
  }
}

resource "aws_iam_role_policy" "file_type_detection_lambda_policy" {
  name   = "${var.environment}-${var.name}-lambda-inline-policy-file-type-detection-task"
  role   = aws_iam_role.file_type_detection_task_lambda_exec.id
  policy = data.aws_iam_policy_document.file_type_detection_task_lambda_inline.json
}

###############################################################################
# CloudWatch Log Group
###############################################################################

resource "aws_cloudwatch_log_group" "file_type_detection_task" {
  name              = "/aws/lambda/${var.environment}-${var.name}-file-type-detection-task"
  retention_in_days = 7
}

###############################################################################
# Lambda Function: file-type-detection-task
###############################################################################

resource "aws_lambda_function" "file_type_detection_task" {
  function_name = "${var.environment}-${var.name}-file-type-detection-task"
  description   = "File type detection task (PDF/XLS/XLSX via extension + MIME validation)"
  role          = aws_iam_role.file_type_detection_task_lambda_exec.arn
  handler       = "src.lambdas.file_type_detection_task.handler.lambda_handler"
  runtime       = "python3.13"

  filename      = data.archive_file.file_type_detection_task_zip.output_path
  source_code_hash = data.archive_file.file_type_detection_task_zip.output_base64sha256

  timeout     = 60
  memory_size = 256

  environment {
    variables = local.file_type_detection_lambda_env
  }

  architectures = ["x86_64"]

  depends_on = [
    aws_cloudwatch_log_group.file_type_detection_task,
    aws_iam_role_policy.file_type_detection_lambda_policy,
    null_resource.package_file_type_detection_task
  ]
}
