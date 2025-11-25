locals {
  cluster_name = element(split("/", var.cluster_arn), length(split("/", var.cluster_arn)) - 1)

  default_dashboard_name = "${var.environment}-${var.name}-ecs-dashboard"
  dashboard_name         = var.dashboard_name != "" ? var.dashboard_name : local.default_dashboard_name

  service_cpu_metrics = [
    for svc in sort(var.service_names) : [
      "AWS/ECS",
      "CPUUtilization",
      "ClusterName",
      local.cluster_name,
      "ServiceName",
      svc,
      { "stat" = "Average" }
    ]
  ]

  service_memory_metrics = [
    for svc in sort(var.service_names) : [
      "AWS/ECS",
      "MemoryUtilization",
      "ClusterName",
      local.cluster_name,
      "ServiceName",
      svc,
      { "stat" = "Average" }
    ]
  ]

  service_running_metrics = [
    for svc in sort(var.service_names) : [
      "AWS/ECS",
      "RunningTaskCount",
      "ClusterName",
      local.cluster_name,
      "ServiceName",
      svc,
      { "stat" = "Average" }
    ]
  ]

  service_desired_metrics = [
    for svc in sort(var.service_names) : [
      "AWS/ECS",
      "DesiredTaskCount",
      "ClusterName",
      local.cluster_name,
      "ServiceName",
      svc,
      { "stat" = "Average" }
    ]
  ]

  alb_dimension = join("/", slice(split("/", var.alb_arn), length(split("/", var.alb_arn)) - 3, length(split("/", var.alb_arn))))

  alb_widgets_base = [
    {
      type   = "metric"
      width  = 24
      height = 6
      properties = {
        title  = "ALB Requests"
        region = var.region
        view   = "timeSeries"
        stat   = "Sum"
        period = 300
        metrics = [
          ["AWS/ApplicationELB", "RequestCount", "LoadBalancer", local.alb_dimension]
        ]
      }
    },
    {
      type   = "metric"
      width  = 24
      height = 6
      properties = {
        title  = "ALB Target 5XX"
        region = var.region
        view   = "timeSeries"
        stat   = "Sum"
        period = 300
        metrics = [
          ["AWS/ApplicationELB", "HTTPCode_Target_5XX_Count", "LoadBalancer", local.alb_dimension]
        ]
      }
    },
    {
      type   = "metric"
      width  = 24
      height = 6
      properties = {
        title  = "ALB Target Response Time (s)"
        region = var.region
        view   = "timeSeries"
        stat   = "p90"
        period = 300
        metrics = [
          ["AWS/ApplicationELB", "TargetResponseTime", "LoadBalancer", local.alb_dimension, { "stat" = "p90" }]
        ]
      }
    }
  ]

  alb_widgets = local.alb_widgets_base

  dashboard_widgets = concat(
    [
      {
        type   = "metric"
        width  = 24
        height = 6
        properties = {
          title   = "ECS Service CPU (%)"
          region  = var.region
          view    = "timeSeries"
          stat    = "Average"
          period  = 300
          metrics = local.service_cpu_metrics
        }
      },
      {
        type   = "metric"
        width  = 24
        height = 6
        properties = {
          title   = "ECS Service Memory (%)"
          region  = var.region
          view    = "timeSeries"
          stat    = "Average"
          period  = 300
          metrics = local.service_memory_metrics
        }
      },
      {
        type   = "metric"
        width  = 24
        height = 6
        properties = {
          title   = "ECS Tasks Desired vs Running"
          region  = var.region
          view    = "timeSeries"
          stat    = "Average"
          period  = 300
          metrics = concat(local.service_desired_metrics, local.service_running_metrics)
        }
      }
    ],
    local.alb_widgets
  )
}

resource "aws_cloudwatch_dashboard" "ecs" {
  count = var.enable_dashboard ? 1 : 0

  dashboard_name = local.dashboard_name
  dashboard_body = jsonencode({
    widgets = local.dashboard_widgets
  })
}

resource "aws_cloudwatch_metric_alarm" "service_cpu" {
  for_each = var.enable_service_alarms ? toset(var.service_names) : []

  alarm_name          = "${var.environment}-${var.name}-${each.key}-ecs-cpu"
  alarm_description   = "High CPUUtilization on ECS service ${each.key}."
  comparison_operator = "GreaterThanOrEqualToThreshold"
  evaluation_periods  = 2
  metric_name         = "CPUUtilization"
  namespace           = "AWS/ECS"
  period              = var.alarm_period
  statistic           = "Average"
  threshold           = var.service_cpu_threshold
  treat_missing_data  = "notBreaching"
  alarm_actions       = var.alarm_actions
  ok_actions          = var.ok_actions

  dimensions = {
    ClusterName = local.cluster_name
    ServiceName = each.key
  }

  tags = var.additional_tags
}

resource "aws_cloudwatch_metric_alarm" "service_memory" {
  for_each = var.enable_service_alarms ? toset(var.service_names) : []

  alarm_name          = "${var.environment}-${var.name}-${each.key}-ecs-memory"
  alarm_description   = "High MemoryUtilization on ECS service ${each.key}."
  comparison_operator = "GreaterThanOrEqualToThreshold"
  evaluation_periods  = 2
  metric_name         = "MemoryUtilization"
  namespace           = "AWS/ECS"
  period              = var.alarm_period
  statistic           = "Average"
  threshold           = var.service_memory_threshold
  treat_missing_data  = "notBreaching"
  alarm_actions       = var.alarm_actions
  ok_actions          = var.ok_actions

  dimensions = {
    ClusterName = local.cluster_name
    ServiceName = each.key
  }

  tags = var.additional_tags
}

resource "aws_cloudwatch_metric_alarm" "service_running_tasks" {
  for_each = var.enable_service_alarms ? toset(var.service_names) : []

  alarm_name          = "${var.environment}-${var.name}-${each.key}-ecs-running-tasks"
  alarm_description   = "Running tasks dropped below threshold for ECS service ${each.key}."
  comparison_operator = "LessThanThreshold"
  evaluation_periods  = 2
  metric_name         = "RunningTaskCount"
  namespace           = "AWS/ECS"
  period              = var.alarm_period
  statistic           = "Average"
  threshold           = var.running_task_minimum
  treat_missing_data  = "breaching"
  alarm_actions       = var.alarm_actions
  ok_actions          = var.ok_actions

  dimensions = {
    ClusterName = local.cluster_name
    ServiceName = each.key
  }

  tags = var.additional_tags
}

resource "aws_cloudwatch_metric_alarm" "alb_5xx" {
  count = var.enable_alb_alarms ? 1 : 0

  alarm_name          = "${var.environment}-${var.name}-alb-target-5xx"
  alarm_description   = "High target 5XX errors on ALB for ECS services."
  comparison_operator = "GreaterThanOrEqualToThreshold"
  evaluation_periods  = 1
  metric_name         = "HTTPCode_Target_5XX_Count"
  namespace           = "AWS/ApplicationELB"
  period              = var.alarm_period
  statistic           = "Sum"
  threshold           = var.alb_5xx_threshold
  treat_missing_data  = "notBreaching"
  alarm_actions       = var.alarm_actions
  ok_actions          = var.ok_actions

  dimensions = {
    LoadBalancer = local.alb_dimension
  }

  tags = var.additional_tags
}

resource "aws_cloudwatch_metric_alarm" "alb_latency" {
  count = var.enable_alb_alarms ? 1 : 0

  alarm_name          = "${var.environment}-${var.name}-alb-latency"
  alarm_description   = "High target response time on ALB for ECS services."
  comparison_operator = "GreaterThanOrEqualToThreshold"
  evaluation_periods  = 2
  metric_name         = "TargetResponseTime"
  namespace           = "AWS/ApplicationELB"
  period              = var.alarm_period
  statistic           = "Average"
  threshold           = var.alb_latency_threshold
  treat_missing_data  = "notBreaching"
  alarm_actions       = var.alarm_actions
  ok_actions          = var.ok_actions

  dimensions = {
    LoadBalancer = local.alb_dimension
  }

  tags = var.additional_tags
}
