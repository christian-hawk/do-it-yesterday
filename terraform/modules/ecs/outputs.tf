output "ecs_cluster_arn" {
  description = "The ARN of the ECS cluster."
  value       = aws_ecs_cluster.this.arn
}

output "ecs_task_definition_arns" {
  description = "The ARN of the ECS task definitions."
  value       = [for task in aws_ecs_task_definition.this : task.arn]
}

output "ecs_service_arns" {
  description = "The ARN of the ECS services."
  value       = [for service in aws_ecs_service.this : service.arn]
}
output "ecs_service_names" {
  description = "The names of the ECS services."
  value       = [for service in aws_ecs_service.this : service.name]
}

output "alb_arn" {
  description = "The ARN of the Application Load Balancer."
  value       = aws_lb.this.arn
}  
}