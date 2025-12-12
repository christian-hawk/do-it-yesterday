AI Monitor Terraform Module

This module launches a daily ECS Fargate task (via EventBridge schedule) and creates an EventBridge rule that publishes to SNS when a task stops with a non-zero exit code. It also creates an ECS Service (with ALB target group and listener rule) so the task can be run as a service during debugging if desired.

Required inputs (see `variables.tf`):

- `ecs_cluster_arn`
- `alb_arn`
- `route53_zone_name`
- `route53_zone_id`
- `listener_arn`
- `sns_emails`
- `ecr_image_url`
- `schedule_cron`
- `vpc_id`
- `subnets`
- `security_groups`

Example usage (in your environment `main.tf`):

```hcl
module "ai_monitor" {
  source = "../../modules/ai-monitor"

  ecs_cluster_arn = "arn:aws:ecs:...:cluster/your-cluster"
  alb_arn         = "arn:aws:elasticloadbalancing:...:loadbalancer/app/your-alb"
  # If you want HTTPS, provide `certificate_arn` and set `listener_port` to 443.
  certificate_arn = "arn:aws:acm:...:certificate/xxxx"
  listener_port    = 443
  vpc_id          = module.vpc.vpc_id
  subnets         = module.vpc.subnet_ids_private
  security_groups = [module.security_groups.security_group_info["ecs_security_group"].id]
  route53_zone_name = "example.com"
  route53_zone_id   = "Z1234567890"
}
```

Notes:
- You must confirm `listener_arn` and `alb_rule_priority` do not conflict with existing ALB rules.
- Subscribers created with `email` protocol require confirmation by the recipient.
