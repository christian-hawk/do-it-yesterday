resource "aws_ecs_cluster" "this" {
  name = "${var.environment}-${var.name}-ecs-cluster"

  tags = merge({
    "Name" = "${var.environment}-${var.name}-acm"
  }, var.additional_tags)
}

resource "aws_ecs_service" "this" {
  for_each = { for container in var.containers : container.name => container }

  name                   = each.key
  cluster                = aws_ecs_cluster.this.id
  task_definition        = aws_ecs_task_definition.this[each.key].arn
  launch_type            = "FARGATE"
  enable_execute_command = true

  deployment_circuit_breaker {
    enable   = true
    rollback = true
  }

  network_configuration {
    subnets          = var.subnet_ids_private
    security_groups  = [var.security_group_id]
    assign_public_ip = false
  }

  dynamic "load_balancer" {
    for_each = each.value.enable_load_balancer ? [1] : []
    content {
      target_group_arn = aws_lb_target_group.this[each.key].arn
      container_name   = each.key
      container_port   = each.value.port
    }
  }

  service_connect_configuration {
    enabled   = true
    namespace = aws_service_discovery_private_dns_namespace.this.arn
  }

  service_registries {
    registry_arn = aws_service_discovery_service.this[each.key].arn
  }

  desired_count = each.value.desired_count
  health_check_grace_period_seconds = 300
  depends_on = [
    aws_lb.this,
    aws_lb_listener_rule.this
  ]

  tags = merge({
    "Name" = each.key
  }, var.additional_tags)
}

resource "aws_ecs_task_definition" "one-off" {
  for_each = { for container in var.init_containers : container.name => container }

  family                   = each.key
  network_mode             = "awsvpc"
  requires_compatibilities = ["FARGATE"]
  cpu                      = each.value.cpu
  memory                   = each.value.memory
  execution_role_arn       = aws_iam_role.ecs_execution_role.arn
  task_role_arn            = aws_iam_role.task_role.arn

  container_definitions = jsonencode(
    [
      merge(
        {
          name         = each.key
          image        = each.value.image
          environment  = each.value.environment
          logConfiguration = {
            logDriver = "awslogs"
            options = {
              awslogs-group         = aws_cloudwatch_log_group.ecs.name
              awslogs-region        = var.region
              awslogs-stream-prefix = each.value.log_stream_name
            }
          }
        },
        coalesce(can(each.value.command) ? {
          command = each.value.command
        } : null, {}),
      )
    ]
  )

  tags = merge({
    "Name" = each.key
  }, var.additional_tags)
}

resource "aws_ecs_task_definition" "this" {
  for_each = { for container in var.containers : container.name => container }

  family                   = each.key
  network_mode             = "awsvpc"
  requires_compatibilities = ["FARGATE"]
  cpu                      = each.value.cpu
  memory                   = each.value.memory
  execution_role_arn       = aws_iam_role.ecs_execution_role.arn
  task_role_arn            = aws_iam_role.task_role.arn

  container_definitions = jsonencode([{
    name         = each.key
    image        = each.value.image
    portMappings = each.value.port_mapping
    environment  = each.value.environment
    logConfiguration = {
      logDriver = "awslogs"
      options = {
        awslogs-group         = aws_cloudwatch_log_group.ecs.name
        awslogs-region        = var.region
        awslogs-stream-prefix = each.value.log_stream_name
      }
    }
  }])

  tags = merge({
    "Name" = each.key
  }, var.additional_tags)
}

resource "null_resource" "migration_task_run" {
  depends_on = [aws_ecs_task_definition.one-off]
  for_each = { for container in var.init_containers : container.name => container }

  triggers = {
    always_run = "${timestamp()}"
  }

  provisioner "local-exec" {
    command = <<EOF
    aws ecs run-task \
      --cluster ${var.environment}-${var.name}-ecs-cluster \
      --task-definition ${aws_ecs_task_definition.one-off[each.key].family} \
      --count 1 --launch-type FARGATE \
      --network-configuration '{
        "awsvpcConfiguration": {
          "assignPublicIp": "DISABLED",
          "securityGroups": ["${var.security_group_id}"],
          "subnets": ${jsonencode(var.subnet_ids_private)}
        }
      }'
EOF
  }
}


resource "aws_cloudwatch_log_group" "ecs" {
  name              = "/aws/ecs/container-logs"
  retention_in_days = var.log_retention_in_days
  kms_key_id        = aws_kms_key.ecs.arn

  tags = merge({
    "Name" = "${var.environment}-${var.name}-ecs-log-group"
  }, var.additional_tags)
}

resource "aws_kms_key" "ecs" {
  description         = "ECS logs KMS keys"
  enable_key_rotation = true
  policy              = <<EOF
  {
      "Version": "2012-10-17",
      "Id": "key-default-1",
      "Statement": [
          {
              "Sid": "Enable IAM User Permissions",
              "Effect": "Allow",
              "Principal": {
                  "AWS": "arn:aws:iam::${var.account_id}:root"
              },
              "Action": "kms:*",
              "Resource": "*"
          },
          {
              "Effect": "Allow",
              "Principal": {
                  "Service": "logs.${var.region}.amazonaws.com"
              },
              "Action": [
                  "kms:Encrypt*",
                  "kms:Decrypt*",
                  "kms:ReEncrypt*",
                  "kms:GenerateDataKey*",
                  "kms:Describe*"
              ],
              "Resource": "*",
              "Condition": {
                  "ArnLike": {
                      "kms:EncryptionContext:aws:logs:arn": "arn:aws:logs:${var.region}:${var.account_id}:*"
                  }
              }
          }
      ]
  }
  EOF
  tags = merge({
    "Name" = "${var.environment}-${var.name}-ecs-kms-key"
  }, var.additional_tags)
}

resource "aws_iam_role" "ecs_execution_role" {
  name = "ecs_execution_role"
  assume_role_policy = jsonencode({
    Version = "2012-10-17",
    Statement = [
      {
        Action = "sts:AssumeRole",
        Effect = "Allow",
        Principal = {
          Service = "ecs-tasks.amazonaws.com"
        }
      }
    ]
  })
}

resource "aws_iam_policy" "ecs_task_policy" {
  name        = "CombinedPolicy"
  description = "IAM policy with both ssmmessages and ECS ExecuteCommand permissions"

  policy = jsonencode({
    Version = "2012-10-17",
    Statement = [
      {
        Effect = "Allow",
        Action = [
          "ssmmessages:CreateControlChannel",
          "ssmmessages:CreateDataChannel",
          "ssmmessages:OpenControlChannel",
          "ssmmessages:OpenDataChannel",
          "ecs:ExecuteCommand",
          "s3:ListBucket",
          "s3:GetObject",
          "s3:PutObject",
          "s3:DeleteObject",
          "textract:*",
          "bedrock:InvokeModel",
          "states:DescribeExecution",
          "states:GetExecutionHistory",
          "states:StopExecution",
          "logs:FilterLogEvents"
        ],
        Resource = "*",
      }
    ]
  })
}


resource "aws_iam_role" "task_role" {
  name = "task_role"
  assume_role_policy = jsonencode({
    Version = "2012-10-17",
    Statement = [
      {
        Action = "sts:AssumeRole",
        Effect = "Allow",
        Principal = {
          Service = "ecs-tasks.amazonaws.com"
        }
      }
    ]
  })
}

resource "aws_iam_role_policy_attachment" "ecs_execution_role_policy" {
  role       = aws_iam_role.ecs_execution_role.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}

resource "aws_iam_role_policy_attachment" "ecs_role" {
  role       = aws_iam_role.task_role.name
  policy_arn = aws_iam_policy.ecs_task_policy.arn
}

resource "aws_iam_role_policy_attachment" "ecs_ecr_read_only" {
  role       = aws_iam_role.ecs_execution_role.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonEC2ContainerRegistryReadOnly"
}

resource "aws_service_discovery_private_dns_namespace" "this" {
  name = "ecs"
  vpc  = var.vpc_id
  tags = merge({
    "Name" = "${var.environment}-${var.name}-ecs-discovery-dns"
  }, var.additional_tags)
}

resource "aws_service_discovery_service" "this" {
  for_each = { for container in var.containers : container.name => container }

  name = each.key

  dns_config {
    namespace_id = aws_service_discovery_private_dns_namespace.this.id

    dns_records {
      ttl  = 10
      type = "A"
    }

    routing_policy = "MULTIVALUE"
  }
  tags = merge({
    "Name" = each.key
  }, var.additional_tags)
}