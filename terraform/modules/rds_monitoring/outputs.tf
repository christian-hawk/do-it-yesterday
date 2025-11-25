output "dashboard_name" {
  value       = var.enable_dashboard ? aws_cloudwatch_dashboard.rds[0].dashboard_name : null
  description = "CloudWatch dashboard name for the RDS instance."
}

output "alarm_names" {
  value = {
    cpu             = length(aws_cloudwatch_metric_alarm.cpu) > 0 ? aws_cloudwatch_metric_alarm.cpu[0].alarm_name : null
    freeable_memory = length(aws_cloudwatch_metric_alarm.freeable_memory) > 0 ? aws_cloudwatch_metric_alarm.freeable_memory[0].alarm_name : null
    free_storage    = length(aws_cloudwatch_metric_alarm.free_storage) > 0 ? aws_cloudwatch_metric_alarm.free_storage[0].alarm_name : null
    connections     = length(aws_cloudwatch_metric_alarm.connections) > 0 ? aws_cloudwatch_metric_alarm.connections[0].alarm_name : null
  }
  description = "Names of created RDS alarms."
}
