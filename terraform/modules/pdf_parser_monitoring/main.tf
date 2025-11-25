data "aws_caller_identity" "current" {}

locals {
  state_machine_name         = "${var.environment}-${var.name}-pdf-parser-sfn"
  computed_state_machine_arn = "arn:aws:states:${var.region}:${data.aws_caller_identity.current.account_id}:stateMachine:${local.state_machine_name}"
  state_machine_arn          = coalesce(var.state_machine_arn, local.computed_state_machine_arn)

  default_dashboard_name = "${var.environment}-${var.name}-pdf-parser-dashboard"
  dashboard_name         = var.dashboard_name != "" ? var.dashboard_name : local.default_dashboard_name

  dynamodb_table_name = coalesce(
    var.dynamodb_table_name,
    "${var.environment}-${var.name}-${var.dynamodb_table_suffix}"
  )

  default_lambda_function_names = {
    api_handler         = "${var.environment}-${var.name}-api-handler"
    ocr_task            = "${var.environment}-${var.name}-ocr-task"
    llm_task            = "${var.environment}-${var.name}-llm-task"
    llm_validation_task = "${var.environment}-${var.name}-llm-validation-task"
    doc_type_validation = "${var.environment}-${var.name}-doc-type-validation-task"
    persistence_task    = "${var.environment}-${var.name}-persistence-task"
    webhook_task        = "${var.environment}-${var.name}-webhook-task"
  }

  lambda_function_names = merge(
    local.default_lambda_function_names,
    var.lambda_function_names
  )

  lambda_error_metrics = [
    for key in sort(keys(local.lambda_function_names)) : [
      "AWS/Lambda",
      "Errors",
      "FunctionName",
      local.lambda_function_names[key],
      { "stat" = "Sum" }
    ]
  ]

  lambda_throttle_metrics = [
    for key in sort(keys(local.lambda_function_names)) : [
      "AWS/Lambda",
      "Throttles",
      "FunctionName",
      local.lambda_function_names[key],
      { "stat" = "Sum" }
    ]
  ]

  lambda_duration_metrics = [
    for key in sort(keys(local.lambda_function_names)) : [
      "AWS/Lambda",
      "Duration",
      "FunctionName",
      local.lambda_function_names[key],
      { "stat" = "p99" }
    ]
  ]

  dashboard_widgets = [
    {
      type   = "metric"
      width  = 24
      height = 6
      properties = {
        title  = "PDF Parser State Machine Executions"
        region = var.region
        view   = "timeSeries"
        stat   = "Sum"
        period = 300
        metrics = [
          ["AWS/States", "ExecutionsStarted", "StateMachineArn", local.state_machine_arn],
          [".", "ExecutionsSucceeded", ".", "."],
          [".", "ExecutionsFailed", ".", "."],
          [".", "ExecutionsTimedOut", ".", "."]
        ]
      }
    },
    {
      type   = "metric"
      width  = 12
      height = 6
      properties = {
        title  = "State Machine Duration (ms)"
        region = var.region
        view   = "timeSeries"
        stat   = "Average"
        period = 300
        metrics = [
          ["AWS/States", "ExecutionTime", "StateMachineArn", local.state_machine_arn, { "stat" = "Average" }]
        ]
      }
    },
    {
      type   = "metric"
      width  = 12
      height = 6
      properties = {
        title   = "Lambda Errors"
        region  = var.region
        view    = "timeSeries"
        stat    = "Sum"
        period  = 300
        metrics = local.lambda_error_metrics
      }
    },
    {
      type   = "metric"
      width  = 12
      height = 6
      properties = {
        title   = "Lambda Throttles"
        region  = var.region
        view    = "timeSeries"
        stat    = "Sum"
        period  = 300
        metrics = local.lambda_throttle_metrics
      }
    },
    {
      type   = "metric"
      width  = 12
      height = 6
      properties = {
        title   = "Lambda Duration p99 (ms)"
        region  = var.region
        view    = "timeSeries"
        stat    = "p99"
        period  = 300
        metrics = local.lambda_duration_metrics
      }
    },
    {
      type   = "metric"
      width  = 24
      height = 6
      properties = {
        title  = "Jobs Table Health"
        region = var.region
        view   = "timeSeries"
        stat   = "Sum"
        period = 300
        metrics = [
          ["AWS/DynamoDB", "ThrottledRequests", "TableName", local.dynamodb_table_name],
          [".", "SystemErrors", ".", "."],
          [".", "UserErrors", ".", "."]
        ]
      }
    }
  ]
}

resource "aws_cloudwatch_dashboard" "pdf_parser" {
  count = var.enable_dashboard ? 1 : 0

  dashboard_name = local.dashboard_name
  dashboard_body = jsonencode({
    widgets = local.dashboard_widgets
  })
}

resource "aws_cloudwatch_metric_alarm" "lambda_errors" {
  for_each = var.enable_alarms && var.enable_lambda_alarms ? local.lambda_function_names : {}

  alarm_name          = "${var.environment}-${var.name}-${each.key}-lambda-errors"
  alarm_description   = "Lambda ${each.value} reported errors in the PDF parser pipeline."
  comparison_operator = "GreaterThanOrEqualToThreshold"
  evaluation_periods  = var.lambda_error_evaluation_periods
  metric_name         = "Errors"
  namespace           = "AWS/Lambda"
  period              = var.alarm_period
  statistic           = "Sum"
  threshold           = var.lambda_error_threshold
  treat_missing_data  = "notBreaching"
  alarm_actions       = var.alarm_actions
  ok_actions          = var.ok_actions

  dimensions = {
    FunctionName = each.value
  }

  tags = var.additional_tags
}

resource "aws_cloudwatch_metric_alarm" "lambda_throttles" {
  for_each = var.enable_alarms && var.enable_lambda_alarms ? local.lambda_function_names : {}

  alarm_name          = "${var.environment}-${var.name}-${each.key}-lambda-throttles"
  alarm_description   = "Lambda ${each.value} was throttled in the PDF parser pipeline."
  comparison_operator = "GreaterThanOrEqualToThreshold"
  evaluation_periods  = var.lambda_throttle_evaluation_periods
  metric_name         = "Throttles"
  namespace           = "AWS/Lambda"
  period              = var.alarm_period
  statistic           = "Sum"
  threshold           = var.lambda_throttle_threshold
  treat_missing_data  = "notBreaching"
  alarm_actions       = var.alarm_actions
  ok_actions          = var.ok_actions

  dimensions = {
    FunctionName = each.value
  }

  tags = var.additional_tags
}

resource "aws_cloudwatch_metric_alarm" "state_machine_failed" {
  count = var.enable_alarms && var.enable_state_machine_alarms ? 1 : 0

  alarm_name          = "${var.environment}-${var.name}-pdf-parser-sfn-failed"
  alarm_description   = "State machine executions failed in the PDF parser pipeline."
  comparison_operator = "GreaterThanOrEqualToThreshold"
  evaluation_periods  = var.state_machine_evaluation_periods
  metric_name         = "ExecutionsFailed"
  namespace           = "AWS/States"
  period              = var.alarm_period
  statistic           = "Sum"
  threshold           = var.state_machine_failure_threshold
  treat_missing_data  = "notBreaching"
  alarm_actions       = var.alarm_actions
  ok_actions          = var.ok_actions

  dimensions = {
    StateMachineArn = local.state_machine_arn
  }

  tags = var.additional_tags
}

resource "aws_cloudwatch_metric_alarm" "state_machine_timeouts" {
  count = var.enable_alarms && var.enable_state_machine_alarms ? 1 : 0

  alarm_name          = "${var.environment}-${var.name}-pdf-parser-sfn-timeouts"
  alarm_description   = "State machine executions timed out in the PDF parser pipeline."
  comparison_operator = "GreaterThanOrEqualToThreshold"
  evaluation_periods  = var.state_machine_evaluation_periods
  metric_name         = "ExecutionsTimedOut"
  namespace           = "AWS/States"
  period              = var.alarm_period
  statistic           = "Sum"
  threshold           = var.state_machine_timeout_threshold
  treat_missing_data  = "notBreaching"
  alarm_actions       = var.alarm_actions
  ok_actions          = var.ok_actions

  dimensions = {
    StateMachineArn = local.state_machine_arn
  }

  tags = var.additional_tags
}

resource "aws_cloudwatch_metric_alarm" "dynamodb_throttles" {
  count = var.enable_alarms && var.enable_dynamodb_alarms ? 1 : 0

  alarm_name          = "${var.environment}-${var.name}-jobs-table-throttles"
  alarm_description   = "DynamoDB throttling detected for the PDF parser jobs table."
  comparison_operator = "GreaterThanOrEqualToThreshold"
  evaluation_periods  = var.dynamodb_evaluation_periods
  metric_name         = "ThrottledRequests"
  namespace           = "AWS/DynamoDB"
  period              = var.alarm_period
  statistic           = "Sum"
  threshold           = var.dynamodb_throttle_threshold
  treat_missing_data  = "notBreaching"
  alarm_actions       = var.alarm_actions
  ok_actions          = var.ok_actions

  dimensions = {
    TableName = local.dynamodb_table_name
  }

  tags = var.additional_tags
}

resource "aws_cloudwatch_metric_alarm" "dynamodb_system_errors" {
  count = var.enable_alarms && var.enable_dynamodb_alarms ? 1 : 0

  alarm_name          = "${var.environment}-${var.name}-jobs-table-system-errors"
  alarm_description   = "DynamoDB system errors detected for the PDF parser jobs table."
  comparison_operator = "GreaterThanOrEqualToThreshold"
  evaluation_periods  = var.dynamodb_evaluation_periods
  metric_name         = "SystemErrors"
  namespace           = "AWS/DynamoDB"
  period              = var.alarm_period
  statistic           = "Sum"
  threshold           = var.dynamodb_throttle_threshold
  treat_missing_data  = "notBreaching"
  alarm_actions       = var.alarm_actions
  ok_actions          = var.ok_actions

  dimensions = {
    TableName = local.dynamodb_table_name
  }

  tags = var.additional_tags
}
