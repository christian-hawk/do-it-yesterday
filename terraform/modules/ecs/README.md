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

## Requirements

No requirements.

## Providers

| Name | Version |
|------|---------|
| <a name="provider_aws"></a> [aws](#provider\_aws) | n/a |
| <a name="provider_aws.main"></a> [aws.main](#provider\_aws.main) | n/a |
| <a name="provider_null"></a> [null](#provider\_null) | n/a |

## Modules

No modules.

## Resources

| Name | Type |
|------|------|
| [aws_alb_listener.http](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/alb_listener) | resource |
| [aws_alb_listener.https](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/alb_listener) | resource |
| [aws_cloudwatch_log_group.ecs](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/cloudwatch_log_group) | resource |
| [aws_ecs_cluster.this](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/ecs_cluster) | resource |
| [aws_ecs_service.this](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/ecs_service) | resource |
| [aws_ecs_task_definition.one-off](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/ecs_task_definition) | resource |
| [aws_ecs_task_definition.this](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/ecs_task_definition) | resource |
| [aws_iam_policy.ecs_task_policy](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/iam_policy) | resource |
| [aws_iam_role.ecs_execution_role](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/iam_role) | resource |
| [aws_iam_role.task_role](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/iam_role) | resource |
| [aws_iam_role_policy_attachment.ecs_ecr_read_only](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/iam_role_policy_attachment) | resource |
| [aws_iam_role_policy_attachment.ecs_execution_role_policy](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/iam_role_policy_attachment) | resource |
| [aws_iam_role_policy_attachment.ecs_role](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/iam_role_policy_attachment) | resource |
| [aws_kms_key.ecs](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/kms_key) | resource |
| [aws_lb.this](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/lb) | resource |
| [aws_lb_listener_rule.this](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/lb_listener_rule) | resource |
| [aws_lb_target_group.this](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/lb_target_group) | resource |
| [aws_route53_record.alb_host_headers](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/route53_record) | resource |
| [aws_service_discovery_private_dns_namespace.this](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/service_discovery_private_dns_namespace) | resource |
| [aws_service_discovery_service.this](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/service_discovery_service) | resource |
| [null_resource.migration_task_run](https://registry.terraform.io/providers/hashicorp/null/latest/docs/resources/resource) | resource |

## Inputs

| Name | Description | Type | Default | Required |
|------|-------------|------|---------|:--------:|
| <a name="input_account_id"></a> [account\_id](#input\_account\_id) | AWS Acount ID | `string` | n/a | yes |
| <a name="input_additional_tags"></a> [additional\_tags](#input\_additional\_tags) | Additional tags to add to all resources | `map(string)` | `{}` | no |
| <a name="input_alb_security_groups"></a> [alb\_security\_groups](#input\_alb\_security\_groups) | List of security group IDs to assign to the ALB. | `list(string)` | `[]` | no |
| <a name="input_alb_tls_cert_arn"></a> [alb\_tls\_cert\_arn](#input\_alb\_tls\_cert\_arn) | The https listner certificate arn | `string` | n/a | yes |
| <a name="input_containers"></a> [containers](#input\_containers) | List of container definitions | <pre>list(object({<br>    name          = string<br>    image         = string<br>    cpu           = number<br>    memory        = number<br>    desired_count = number<br>    port_mapping = list(object({<br>      containerPort = number<br>      hostPort      = number<br>    }))<br>    port                 = number<br>    log_stream_name      = string<br>    health_check_path    = string<br>    enable_load_balancer = bool<br>    environment = list(object({<br>      name  = string<br>      value = string<br>    }))<br>  }))</pre> | `[]` | no |
| <a name="input_env_in_header_condition"></a> [env\_in\_header\_condition](#input\_env\_in\_header\_condition) | Whether need to add environment name in host\_header of lb listener | `bool` | n/a | yes |
| <a name="input_environment"></a> [environment](#input\_environment) | Environment name | `string` | n/a | yes |
| <a name="input_idle_timeout"></a> [idle\_timeout](#input\_idle\_timeout) | LB idle timeout | `number` | `60` | no |
| <a name="input_init_containers"></a> [init\_containers](#input\_init\_containers) | List of one-off container definitions | <pre>list(object({<br>    name          = string<br>    image         = string<br>    command       = list(string)<br>    cpu           = number<br>    memory        = number<br>    desired_count = number<br><br>    log_stream_name      = string<br>    environment = list(object({<br>      name  = string<br>      value = string<br>    }))<br>  }))</pre> | `[]` | no |
| <a name="input_lb_internal"></a> [lb\_internal](#input\_lb\_internal) | Whether ALB is internal | `bool` | n/a | yes |
| <a name="input_log_retention_in_days"></a> [log\_retention\_in\_days](#input\_log\_retention\_in\_days) | Specifies the number of days you want to retain log events in the specified log group. | `number` | n/a | yes |
| <a name="input_name"></a> [name](#input\_name) | Name of the project | `string` | n/a | yes |
| <a name="input_public_subnet_ids"></a> [public\_subnet\_ids](#input\_public\_subnet\_ids) | List of IDs of public subnets | `list(string)` | n/a | yes |
| <a name="input_region"></a> [region](#input\_region) | The AWS region. | `string` | n/a | yes |
| <a name="input_route53_zone_id"></a> [route53\_zone\_id](#input\_route53\_zone\_id) | Route53 zone id | `string` | n/a | yes |
| <a name="input_route53_zone_name"></a> [route53\_zone\_name](#input\_route53\_zone\_name) | Route53 zone name | `string` | n/a | yes |
| <a name="input_security_group_id"></a> [security\_group\_id](#input\_security\_group\_id) | Security group ID | `string` | n/a | yes |
| <a name="input_subnet_ids_private"></a> [subnet\_ids\_private](#input\_subnet\_ids\_private) | Private subnet IDs | `list(string)` | n/a | yes |
| <a name="input_vpc_cidr"></a> [vpc\_cidr](#input\_vpc\_cidr) | The VPC CIDR block | `string` | `"10.0.0.0/8"` | no |
| <a name="input_vpc_id"></a> [vpc\_id](#input\_vpc\_id) | VPC ID where the ECS and ALB will be deployed | `string` | n/a | yes |

## Outputs

| Name | Description |
|------|-------------|
| <a name="output_ecs_cluster_arn"></a> [ecs\_cluster\_arn](#output\_ecs\_cluster\_arn) | The ARN of the ECS cluster. |
| <a name="output_ecs_task_definition_arns"></a> [ecs\_task\_definition\_arns](#output\_ecs\_task\_definition\_arns) | The ARN of the ECS task definitions. |

## terraform-docs

To generate this document run the following command from repository directory where `README.md` file needs to be generated. Examples (/terraform/modules/acm or /terraform/environments/dev)

```shell
terraform-docs -c ../../.terraform-docs.yml --header-from ../../doc/HEADER_FILE_NAME . > README.md
```
example:
```shell
terraform-docs -c ../../.terraform-docs.yml --header-from ../../doc/acm.md . > README.md
```

Read more on installation and configuration of the `terraform-docs` tool here:
<https://terraform-docs.io/user-guide/>
