output "dashboard_name" {
  value       = var.enable_dashboard ? aws_cloudwatch_dashboard.pdf_parser[0].dashboard_name : null
  description = "CloudWatch dashboard name for the PDF parser pipeline."
}

output "alarm_names" {
  value = {
    lambda_errors         = { for key, alarm in aws_cloudwatch_metric_alarm.lambda_errors : key => alarm.alarm_name }
    lambda_throttles      = { for key, alarm in aws_cloudwatch_metric_alarm.lambda_throttles : key => alarm.alarm_name }
    state_machine_failed  = length(aws_cloudwatch_metric_alarm.state_machine_failed) > 0 ? aws_cloudwatch_metric_alarm.state_machine_failed[0].alarm_name : null
    state_machine_timeout = length(aws_cloudwatch_metric_alarm.state_machine_timeouts) > 0 ? aws_cloudwatch_metric_alarm.state_machine_timeouts[0].alarm_name : null
    dynamodb_throttles    = length(aws_cloudwatch_metric_alarm.dynamodb_throttles) > 0 ? aws_cloudwatch_metric_alarm.dynamodb_throttles[0].alarm_name : null
    dynamodb_system       = length(aws_cloudwatch_metric_alarm.dynamodb_system_errors) > 0 ? aws_cloudwatch_metric_alarm.dynamodb_system_errors[0].alarm_name : null
  }
  description = "Names of created alarms grouped by resource type."
}
