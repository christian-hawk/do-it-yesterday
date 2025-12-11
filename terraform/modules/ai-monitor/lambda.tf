resource "aws_iam_role" "tg_config_lambda_exec" {
  name = "${var.environment}-${var.name}-tg-config-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "lambda.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })

  tags = merge({
    "Name" = "${var.environment}-${var.name}-tg-config-role"
  }, var.additional_tags)
}

resource "aws_iam_policy" "lambda_policy" {
  name = "${var.environment}-${var.name}-tg-config-policy"
  policy = jsonencode({
    Version = "2012-10-17",
    Statement = [
      {
        Effect = "Allow",
        Action = [
          "ecs:DescribeTasks",
          "ecs:ListTasks",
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
          "elasticloadbalancing:DeleteLoadBalancer",
          "elasticloadbalancing:RegisterTargets"
        ],
        Resource = "*"
      },
      {
        Effect : "Allow",
        Action : [
          "sts:AssumeRole",
        ],
        Resource : "arn:aws:iam::346729968912:role/route53-crossaccount-role"
      },
      {
        Effect : "Allow",
        Action : [
          "logs:CreateLogGroup",
          "logs:CreateLogStream",
          "logs:PutLogEvents"
        ],
        Resource : "*"
      }
    ]
  })
}

resource "aws_iam_role_policy_attachment" "lambda_attach" {
  role       = aws_iam_role.tg_config_lambda_exec.name
  policy_arn = aws_iam_policy.lambda_policy.arn
}

resource "archive_file" "tg_config_lambda_zip" {
  type        = "zip"
  source_file = "${path.module}/tg_config_lambda/lambda_function.py"
  output_path = "${path.module}/lambda_function.zip"
}

resource "aws_lambda_function" "this" {
  function_name    = "${var.environment}-${var.name}-tg-config"
  description      = "Lambda function to config the e2e ai tests for the ${var.environment}-${var.name} environment"
  role             = aws_iam_role.tg_config_lambda_exec.arn
  handler          = "lambda_function.lambda_handler"
  runtime          = "python3.12"
  filename         = archive_file.tg_config_lambda_zip.output_path
  source_code_hash = archive_file.tg_config_lambda_zip.output_base64sha256
  timeout          = 300
  environment {
    variables = merge(
      var.env_vars,
      {
        TASK_DEFINITION_ARN = aws_ecs_task_definition.this.arn
        TARGET_GROUP_ARN    = aws_lb_target_group.this.arn
        ECS_CLUSTER_ARN     = var.ecs_cluster_arn
        CONTAINER_PORT      = tostring(var.container_port)
      }
    )
  }
  tags = merge({
    "Name" = "${var.environment}-${var.name}-tg-config"
  }, var.additional_tags)
}


resource "aws_cloudwatch_event_target" "target" {
  rule = aws_cloudwatch_event_rule.schedule.name
  arn  = aws_lambda_function.this.arn
}

resource "aws_lambda_permission" "allow_events" {
  statement_id  = "AllowExecutionFromEvents"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.this.function_name
  principal     = "events.amazonaws.com"
  source_arn    = aws_cloudwatch_event_rule.schedule.arn
}
