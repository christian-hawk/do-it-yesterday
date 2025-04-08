output "ecs_cluster_arn" {
  description = "The ARN of the ECS cluster."
  value       = aws_ecs_cluster.this.arn
}

output "ecs_task_definition_arns" {
  description = "The ARN of the ECS task definitions."
  value       = [for task in aws_ecs_task_definition.this : task.arn]
}

