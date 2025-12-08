locals {
  # Set to "AWS_IAM" if enable_api_auth is true, otherwise "NONE"
  api_handler_url_auth_type = var.enable_api_auth ? "AWS_IAM" : "NONE"

  # Name for the optional invoker role (only used when AWS_IAM)
  api_handler_invoker_role_name = "${var.environment}-${var.name}-api-handler-url-invoker"

  # Who can assume the invoker role (when AWS_IAM). Adjust as needed.
  # Example allows anyone in the current account; replace/extend with specific ARNs if desired.
  allowed_assume_principals = [
    "arn:aws:iam::${data.aws_caller_identity.current.account_id}:root"
  ]
}

data "aws_caller_identity" "current" {}


resource "null_resource" "package_api_handler" {
  triggers = {
    always_run = timestamp()
  }
  provisioner "local-exec" {
    working_dir = "${path.module}/../../../ai-processors"
    command = <<EOF
      chmod +x scripts/package_lambda.sh
      ./scripts/package_lambda.sh api_handler --no-zip
    EOF
    environment = {
      ENVIRONMENT = var.environment
    }
  }
}

data "archive_file" "api_handler_zip" {
  type        = "zip"
  source_dir  = "${path.module}/../../../ai-processors/dist/api_handler_package"
  output_path = "${path.module}/../../../ai-processors/dist/api_handler.zip"
  depends_on  = [null_resource.package_api_handler]
}


data "aws_iam_policy_document" "api_handler_lambda_trust" {
  statement {
    effect = "Allow"
    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
    actions = ["sts:AssumeRole"]
  }
}

resource "aws_iam_role" "api_handler_lambda_exec" {
  name               = "${var.environment}-${var.name}-api-handler-lambda-exec-role"
  assume_role_policy = data.aws_iam_policy_document.api_handler_lambda_trust.json
}

data "aws_iam_policy_document" "api_handler_lambda_inline" {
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
    effect = "Allow"
    actions = ["states:StartExecution"]
    resources = [
      "${aws_sfn_state_machine.ocr_llm_pipeline.arn}",
      "${aws_sfn_state_machine.consolidation_pipeline.arn}"
    ]
  }

  statement {
    effect    = "Allow"
    actions   = ["sts:AssumeRole"]
    resources = ["*"]
  }
}

resource "aws_iam_role_policy" "api_handler_lambda_policy" {
  name   = "${var.environment}-${var.name}-lambda-inline-policy-api-handler"
  role   = aws_iam_role.api_handler_lambda_exec.id
  policy = data.aws_iam_policy_document.api_handler_lambda_inline.json
}

resource "aws_cloudwatch_log_group" "api_handler" {
  name              = "/aws/lambda/${var.environment}-${var.name}-api-handler"
  retention_in_days = 7
}

resource "aws_lambda_function" "api_handler" {
  function_name = "${var.environment}-${var.name}-api-handler"
  description   = "api handler for Amazon Textract"
  role          = aws_iam_role.api_handler_lambda_exec.arn
  handler       = "src.lambdas.api_handler.handler.lambda_handler"
  runtime       = "python3.13"

  filename      = data.archive_file.api_handler_zip.output_path
  source_code_hash = data.archive_file.api_handler_zip.output_base64sha256

  timeout     = 60
  memory_size = 128

  environment {
    variables = local.api_handler_lambda_env
  }

  architectures = ["x86_64"]

  depends_on = [
    aws_cloudwatch_log_group.api_handler,
    aws_iam_role_policy.api_handler_lambda_policy,
    null_resource.package_api_handler
  ]
}

resource "aws_lambda_function_url" "api_handler" {
  function_name      = aws_lambda_function.api_handler.function_name
  authorization_type = local.api_handler_url_auth_type
}

resource "aws_lambda_permission" "api_handler_public_url" {
  count = local.api_handler_url_auth_type == "NONE" ? 1 : 0

  statement_id                = "AllowPublicFunctionUrlInvoke"
  action                      = "lambda:InvokeFunctionUrl"
  function_name               = aws_lambda_function.api_handler.function_name
  principal                   = "*"
  function_url_auth_type      = "NONE"
}

data "aws_iam_policy_document" "api_handler_url_invoker_assume" {
  statement {
    effect = "Allow"
    principals {
      type        = "AWS"
      identifiers = local.allowed_assume_principals
    }
    actions = ["sts:AssumeRole"]
  }
}

resource "aws_iam_role" "api_handler_url_invoker" {
  count              = local.api_handler_url_auth_type == "AWS_IAM" ? 1 : 0
  name               = local.api_handler_invoker_role_name
  assume_role_policy = data.aws_iam_policy_document.api_handler_url_invoker_assume.json
}

data "aws_iam_policy_document" "api_handler_url_invoke" {
  statement {
    sid     = "AllowInvokeApiHandlerFunctionUrl"
    effect  = "Allow"
    actions = ["lambda:InvokeFunctionUrl"]
    # Note the /url/* suffix required for Function URL ARNs
    resources = ["${aws_lambda_function.api_handler.arn}/url/*"]

    condition {
      test     = "StringEquals"
      variable = "lambda:FunctionUrlAuthType"
      values   = ["AWS_IAM"]
    }
  }
}

resource "aws_iam_policy" "api_handler_url_invoke" {
  count       = local.api_handler_url_auth_type == "AWS_IAM" ? 1 : 0
  name        = "${var.environment}-${var.name}-api-handler-url-invoke"
  description = "Permit invoking the Lambda Function URL for api_handler"
  policy      = data.aws_iam_policy_document.api_handler_url_invoke.json
}

resource "aws_iam_role_policy_attachment" "api_handler_url_invoke_attach" {
  count      = local.api_handler_url_auth_type == "AWS_IAM" ? 1 : 0
  role       = aws_iam_role.api_handler_url_invoker[0].name
  policy_arn = aws_iam_policy.api_handler_url_invoke[0].arn
}