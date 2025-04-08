# Terraform Module: AWS ECS with ALB and Cloudflare DNS Module

This Terraform module deploys an AWS ECS cluster, services, task definitions with associated Application Load Balancer (ALB) and creates DNS records in Cloudflare for each ECS service that is exposed via the load balancer.

## Features

- Provisions an ECS cluster on AWS.
- Configures ALB with HTTP and HTTPS listeners.
- Sets up target groups for ECS services.
- Forwards traffic from the ALB to the ECS services.
- Creates CNAME records in Route53 pointing to the ALB for each exposed service.
- Configures logging to AWS CloudWatch logs.
- Configures service discovery.


## Usage
```terraform
module "ecs" {
  source                = "../../modules/ecs"

  subnet_ids_private      = ["subnet-11111,subnet-22222"]
  public_subnet_ids       = ["subnet-33333,subnet-44444"]
  security_group_id       = ["sg-111222333"]
  vpc_id                  = "vpc-12345"
  environment             = var.environment
  region                  = "eu-central-1"
  name                    = "project_name"
  route53_zone_name       = "example.com"
  route53_zone_id         = "111222333444"
  lb_internal             = false
  alb_tls_cert_arn        = "aws_certificate_arn"
  account_id              = "1234567899"
  log_retention_in_days   = 365
  env_in_header_condition = false

  # ALB Configurations
  alb_security_groups = ["sg-333444555666"]


  # One-off task for migrations
  init_containers = [
    {
      name    = "db_seeder"
      image   = "${data.aws_caller_identity.current.account_id}.dkr.ecr.${var.region}.amazonaws.com/trivantus/backend:latest"
      command = ["bash", "scripts/prestart.sh"]
      cpu     = 512
      memory  = 1024
      environment = [
        { name = "ENV", value = "dev" },
      ]

      log_stream_name      = "db_seeder"
      desired_count        = 1
    },
  ]

  # ECS Task & Service Configuration
  containers = [
   {
      name   = "backend"
      image  = "${data.aws_caller_identity.current.account_id}.dkr.ecr.${var.region}.amazonaws.com/backend:latest"
      cpu    = 256
      memory = 512
      port   = 8000
      environment = [
        { name = "ENV", value = "dev" },
      ]
      port_mapping = [
        {
          containerPort = 8000
          hostPort      = 8000
        }
      ]
      log_stream_name      = "server"
      health_check_path    = "/"
      enable_load_balancer = true
      desired_count        = 1
    },
    {
      name   = "landing"
      image  = "${data.aws_caller_identity.current.account_id}.dkr.ecr.${var.region}.amazonaws.com/landing:latest"
      cpu    = 256
      memory = 512
      port   = 8000
      environment = [
        { name = "ENV", value = "dev" },
      ]
      port_mapping = [
        {
          containerPort = 8000
          hostPort      = 8000
        }
      ]
      log_stream_name      = "landing"
      health_check_path    = "/"
      enable_load_balancer = true
      desired_count        = 1
    },
  ]

  additional_tags = {
    "Environment" = "dev"
    "Project"     = "project_name"
  }
}
```