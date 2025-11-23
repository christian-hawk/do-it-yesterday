output "dashboard_name" {
  value       = var.enable_dashboard ? aws_cloudwatch_dashboard.ecs[0].dashboard_name : null
  description = "CloudWatch dashboard name for ECS."
}

output "alarm_names" {
  value = {
    service_cpu     = { for name, alarm in aws_cloudwatch_metric_alarm.service_cpu : name => alarm.alarm_name }
    service_memory  = { for name, alarm in aws_cloudwatch_metric_alarm.service_memory : name => alarm.alarm_name }
    service_running = { for name, alarm in aws_cloudwatch_metric_alarm.service_running_tasks : name => alarm.alarm_name }
    alb_5xx         = length(aws_cloudwatch_metric_alarm.alb_5xx) > 0 ? aws_cloudwatch_metric_alarm.alb_5xx[0].alarm_name : null
    alb_latency     = length(aws_cloudwatch_metric_alarm.alb_latency) > 0 ? aws_cloudwatch_metric_alarm.alb_latency[0].alarm_name : null
  }
  description = "Names of created ECS and ALB alarms."
}
