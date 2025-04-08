output "repository_urls" {
  description = "Map of ECR repository URLs keyed by repository name."
  value       = { for repo_name, repo in aws_ecr_repository.this : repo_name => repo.repository_url }
}
