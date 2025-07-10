locals {
  lambda_functions = ["get_root", "post_root", "get_pending"]
}

resource "archive_file" "lambda_zip" {
  for_each     = toset(local.lambda_functions)
  type         = "zip"
  source_file  = "${path.module}/wakeup_lambdas/${each.key}/lambda_function.py"
  output_path  = "${path.module}/wakeup_lambdas/${each.key}.zip"
}



resource "aws_iam_role" "lambda_exec" {
  name = "${var.environment}-${var.name}-wakeup-lambda-role"
  assume_role_policy = jsonencode({
    Version = "2012-10-17",
    Statement = [{
      Action    = "sts:AssumeRole",
      Effect    = "Allow",
      Principal = {
        Service = "lambda.amazonaws.com"
      }
    }]
  })
}

resource "aws_iam_role_policy_attachment" "lambda_basic_exec" {
  role       = aws_iam_role.lambda_exec.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

resource "aws_iam_role_policy" "lambda_assume_secrets_role" {
  name = "AllowAssumeSecretsManagerRole"
  role = aws_iam_role.lambda_exec.name

  policy = jsonencode({
    Version = "2012-10-17",
    Statement = [
      {
        Effect = "Allow",
        Action = "sts:AssumeRole",
        Resource = "arn:aws:iam::346729968912:role/secrets-manager-ghtoken-crossaccount-role"
      }
    ]
  })
}

resource "aws_iam_role_policy" "lambda_manage_rds" {
  name = "AllowDescribeAndStartRDS"
  role = aws_iam_role.lambda_exec.name

  policy = jsonencode({
    Version = "2012-10-17",
    Statement = [
      {
        Effect = "Allow",
        Action = [
          "rds:DescribeDBInstances",
          "rds:StartDBInstance"
        ],
        Resource = "*"
      }
    ]
  })
}

resource "aws_lambda_function" "env_handler" {
  for_each         = toset(["get_root", "post_root", "get_pending"])
  function_name    = "${var.environment}-${var.name}-${each.key}"
  role             = aws_iam_role.lambda_exec.arn
  runtime          = "python3.11"
  handler          = "lambda_function.lambda_handler"
  filename         = "${path.module}/wakeup_lambdas/${each.key}.zip"
  source_code_hash   = archive_file.lambda_zip[each.key].output_base64sha256
  timeout          = 60
  environment {
    variables = merge(
      var.environment_variables, 
      {
        for i, domain in var.apigw_custom_domains :
        "Route53_DOMAIN_${i}" => domain
      },
      {
        for i in range(length(var.apigw_custom_domains)) :
        "ROUTE53_TARGET_${i}" => aws_apigatewayv2_domain_name.custom[i].domain_name_configuration[0].target_domain_name
      }
    )
  }
}

resource "aws_apigatewayv2_api" "api" {
  name          = "${var.environment}-${var.name}-api"
  protocol_type = "HTTP"
}

resource "aws_apigatewayv2_integration" "lambda" {
  for_each          = aws_lambda_function.env_handler
  api_id            = aws_apigatewayv2_api.api.id
  integration_type  = "AWS_PROXY"
  integration_uri   = each.value.invoke_arn
  integration_method = "POST"
  payload_format_version = "2.0"
}

resource "aws_apigatewayv2_route" "routes" {
  for_each = {
    "GET /"     = "get_root"
    "POST /"    = "post_root"
    "GET /pending" = "get_pending"
  }
  api_id    = aws_apigatewayv2_api.api.id
  route_key = each.key
  target    = "integrations/${aws_apigatewayv2_integration.lambda[each.value].id}"
}

resource "aws_apigatewayv2_stage" "default" {
  api_id      = aws_apigatewayv2_api.api.id
  name        = "$default"
  auto_deploy = true
}

resource "aws_lambda_permission" "api_gateway" {
  for_each = aws_lambda_function.env_handler
  statement_id  = "AllowAPIGatewayInvoke-${each.key}"
  action        = "lambda:InvokeFunction"
  function_name = each.value.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_apigatewayv2_api.api.execution_arn}/*/*"
}

resource "aws_apigatewayv2_domain_name" "custom" {
  count       = length(var.apigw_custom_domains)
  domain_name = var.apigw_custom_domains[count.index]
  domain_name_configuration {
    certificate_arn = var.certificate_arn
    endpoint_type   = "REGIONAL"
    security_policy = "TLS_1_2"
  }
}

resource "aws_apigatewayv2_api_mapping" "custom" {
  count       = length(var.apigw_custom_domains)
  api_id      = aws_apigatewayv2_api.api.id
  domain_name = aws_apigatewayv2_domain_name.custom[count.index].domain_name
  stage       = aws_apigatewayv2_stage.default.name
}


resource "aws_cloudwatch_event_rule" "wakeup_schedule" {
  count = var.wakeup_schedule_expression != null ? 1 : 0
  name  = "${var.environment}-${var.name}-wakeup-schedule"
  schedule_expression = var.wakeup_schedule_expression
}

resource "aws_cloudwatch_event_target" "wakeup_target" {
  count = var.wakeup_schedule_expression != null ? 1 : 0
  rule  = aws_cloudwatch_event_rule.wakeup_schedule[0].name
  arn   = aws_lambda_function.env_handler["post_root"].arn
}

resource "aws_lambda_permission" "wakeup_allow_events" {
  count         = var.wakeup_schedule_expression != null ? 1 : 0
  statement_id  = "AllowExecutionFromEvents"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.env_handler["post_root"].function_name
  principal     = "events.amazonaws.com"
  source_arn    = aws_cloudwatch_event_rule.wakeup_schedule[0].arn
}
