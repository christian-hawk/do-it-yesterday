resource "aws_iam_role" "shutdown_lambda_exec" {
  name = "${var.environment}-${var.name}-shutdown-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Principal = { Service = "lambda.amazonaws.com" }
      Action = "sts:AssumeRole"
    }]
  })

  tags = merge({
      "Name" = "${var.environment}-${var.name}-shutdown-role"
  }, var.additional_tags)
}

resource "aws_iam_policy" "lambda_policy" {
  name   = "${var.environment}-${var.name}-shutdown-policy"
  policy = jsonencode({
    Version = "2012-10-17",
    Statement = [
      {
        Effect   = "Allow",
        Action   = [
          "ecs:UpdateService",
          "rds:StopDBInstance",
          "ec2:TerminateInstances",
          "ec2:DescribeInstances",
          "ec2:DescribeNatGateways",
          "ec2:DescribeClientVpnEndpoints",
          "ec2:StopInstances",
          "ec2:ReleaseAddress",
          "ec2:DeleteNatGateway",
          "ec2:DeleteClientVpnEndpoint",
          "elasticloadbalancing:DeleteLoadBalancer"
        ],
        Resource = "*"
      },
      {
        Effect: "Allow",
        Action: [
          "sts:AssumeRole",
        ],
        Resource: "arn:aws:iam::346729968912:role/route53-crossaccount-role"
      },
      {
        Effect: "Allow",
        Action: [
          "logs:CreateLogGroup",
          "logs:CreateLogStream",
          "logs:PutLogEvents"
        ],
        Resource: "*"
      }
    ]
  })
}

resource "aws_iam_role_policy_attachment" "lambda_attach" {
  role       = aws_iam_role.shutdown_lambda_exec.name
  policy_arn = aws_iam_policy.lambda_policy.arn
}

resource "archive_file" "shutdown_lambda_zip" {
  type        = "zip"
  source_file = "${path.module}/shutdown_lambda/lambda_function.py"
  output_path = "${path.module}/lambda_function.zip"
}

resource "aws_lambda_function" "this" {
  function_name = "${var.environment}-${var.name}-hibernation-scheduler"
  description   = "Lambda function to manage hibernation of resources in the ${var.environment}-${var.name} environment"
  role          = aws_iam_role.shutdown_lambda_exec.arn
  handler       = "lambda_function.lambda_handler"
  runtime       = "python3.12"
  filename      = archive_file.shutdown_lambda_zip.output_path
  source_code_hash   = archive_file.shutdown_lambda_zip.output_base64sha256
  timeout       = 300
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
      # {API_GW_ENDPOINT = aws_apigatewayv2_api.api.api_endpoint}, 
      # {R53_RECORDS = join(",", var.apigw_custom_domains)}
    )
  }
  tags = merge({
    "Name" = "${var.environment}-${var.name}-hibernation-scheduler"
  }, var.additional_tags)
}

resource "aws_cloudwatch_event_rule" "schedule" {
  count = var.shutdown_schedule_expression != null ? 1 : 0
  name  = "${var.environment}-${var.name}-shutdown-schedule"
  schedule_expression = var.shutdown_schedule_expression
}

resource "aws_cloudwatch_event_target" "target" {
  count = var.shutdown_schedule_expression != null ? 1 : 0
  rule  = aws_cloudwatch_event_rule.schedule[0].name
  arn   = aws_lambda_function.this.arn
}

resource "aws_lambda_permission" "allow_events" {
  count         = var.shutdown_schedule_expression != null ? 1 : 0
  statement_id  = "AllowExecutionFromEvents"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.this.function_name
  principal     = "events.amazonaws.com"
  source_arn    = aws_cloudwatch_event_rule.schedule[0].arn
}
