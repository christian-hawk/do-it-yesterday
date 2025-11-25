locals {
  db_identifier = var.db_instance_identifier != "" ? var.db_instance_identifier : "${var.environment}-${var.name}-rds"

  default_dashboard_name = "${var.environment}-${var.name}-rds-dashboard"
  dashboard_name         = var.dashboard_name != "" ? var.dashboard_name : local.default_dashboard_name

  dashboard_widgets = [
    {
      type   = "metric"
      width  = 24
      height = 6
      properties = {
        title  = "RDS CPU and Connections"
        region = var.region
        view   = "timeSeries"
        stat   = "Average"
        period = 300
        metrics = [
          ["AWS/RDS", "CPUUtilization", "DBInstanceIdentifier", local.db_identifier, { "stat" = "Average" }],
          [".", "DatabaseConnections", ".", ".", { "stat" = "Average" }]
        ]
      }
    },
    {
      type   = "metric"
      width  = 24
      height = 6
      properties = {
        title  = "RDS Freeable Memory (bytes)"
        region = var.region
        view   = "timeSeries"
        stat   = "Average"
        period = 300
        metrics = [
          ["AWS/RDS", "FreeableMemory", "DBInstanceIdentifier", local.db_identifier, { "stat" = "Average" }]
        ]
      }
    },
    {
      type   = "metric"
      width  = 24
      height = 6
      properties = {
        title  = "RDS Free Storage (bytes)"
        region = var.region
        view   = "timeSeries"
        stat   = "Average"
        period = 300
        metrics = [
          ["AWS/RDS", "FreeStorageSpace", "DBInstanceIdentifier", local.db_identifier, { "stat" = "Average" }]
        ]
      }
    },
    {
      type   = "metric"
      width  = 24
      height = 6
      properties = {
        title  = "RDS IOPS (Read/Write)"
        region = var.region
        view   = "timeSeries"
        stat   = "Average"
        period = 300
        metrics = [
          ["AWS/RDS", "ReadIOPS", "DBInstanceIdentifier", local.db_identifier, { "stat" = "Average" }],
          [".", "WriteIOPS", ".", ".", { "stat" = "Average" }]
        ]
      }
    },
    {
      type   = "metric"
      width  = 24
      height = 6
      properties = {
        title  = "RDS Latency (Read/Write ms)"
        region = var.region
        view   = "timeSeries"
        stat   = "Average"
        period = 300
        metrics = [
          ["AWS/RDS", "ReadLatency", "DBInstanceIdentifier", local.db_identifier, { "stat" = "Average" }],
          [".", "WriteLatency", ".", ".", { "stat" = "Average" }]
        ]
      }
    }
  ]
}

resource "aws_cloudwatch_dashboard" "rds" {
  count = var.enable_dashboard ? 1 : 0

  dashboard_name = local.dashboard_name
  dashboard_body = jsonencode({
    widgets = local.dashboard_widgets
  })
}

resource "aws_cloudwatch_metric_alarm" "cpu" {
  count = var.enable_alarms ? 1 : 0

  alarm_name          = "${var.environment}-${var.name}-rds-cpu"
  alarm_description   = "High CPUUtilization on RDS instance ${local.db_identifier}."
  comparison_operator = "GreaterThanOrEqualToThreshold"
  evaluation_periods  = 2
  metric_name         = "CPUUtilization"
  namespace           = "AWS/RDS"
  period              = var.alarm_period
  statistic           = "Average"
  threshold           = var.cpu_threshold
  treat_missing_data  = "notBreaching"
  alarm_actions       = var.alarm_actions
  ok_actions          = var.ok_actions

  dimensions = {
    DBInstanceIdentifier = local.db_identifier
  }

  tags = var.additional_tags
}

resource "aws_cloudwatch_metric_alarm" "freeable_memory" {
  count = var.enable_alarms ? 1 : 0

  alarm_name          = "${var.environment}-${var.name}-rds-freeable-memory"
  alarm_description   = "Low FreeableMemory on RDS instance ${local.db_identifier}."
  comparison_operator = "LessThanOrEqualToThreshold"
  evaluation_periods  = 2
  metric_name         = "FreeableMemory"
  namespace           = "AWS/RDS"
  period              = var.alarm_period
  statistic           = "Average"
  threshold           = var.freeable_memory_threshold_bytes
  treat_missing_data  = "notBreaching"
  alarm_actions       = var.alarm_actions
  ok_actions          = var.ok_actions

  dimensions = {
    DBInstanceIdentifier = local.db_identifier
  }

  tags = var.additional_tags
}

resource "aws_cloudwatch_metric_alarm" "free_storage" {
  count = var.enable_alarms ? 1 : 0

  alarm_name          = "${var.environment}-${var.name}-rds-free-storage"
  alarm_description   = "Low FreeStorageSpace on RDS instance ${local.db_identifier}."
  comparison_operator = "LessThanOrEqualToThreshold"
  evaluation_periods  = 2
  metric_name         = "FreeStorageSpace"
  namespace           = "AWS/RDS"
  period              = var.alarm_period
  statistic           = "Average"
  threshold           = var.free_storage_threshold_bytes
  treat_missing_data  = "notBreaching"
  alarm_actions       = var.alarm_actions
  ok_actions          = var.ok_actions

  dimensions = {
    DBInstanceIdentifier = local.db_identifier
  }

  tags = var.additional_tags
}

resource "aws_cloudwatch_metric_alarm" "connections" {
  count = var.enable_alarms ? 1 : 0

  alarm_name          = "${var.environment}-${var.name}-rds-connections"
  alarm_description   = "High database connections on RDS instance ${local.db_identifier}."
  comparison_operator = "GreaterThanOrEqualToThreshold"
  evaluation_periods  = 2
  metric_name         = "DatabaseConnections"
  namespace           = "AWS/RDS"
  period              = var.alarm_period
  statistic           = "Average"
  threshold           = var.connection_threshold
  treat_missing_data  = "notBreaching"
  alarm_actions       = var.alarm_actions
  ok_actions          = var.ok_actions

  dimensions = {
    DBInstanceIdentifier = local.db_identifier
  }

  tags = var.additional_tags
}
