data "aws_region" "current" {}

data "aws_lb" "this" {
  arn = var.alb_arn
}

locals {
  ai_monitor_host = "${var.environment}-${var.name}-${var.host_name}.${var.route53_zone_name}"
}

resource "aws_sns_topic" "this" {
  name = "${var.environment}-${var.name}-ai-monitor-alerts-${substr(md5(var.ecr_image_url), 0, 6)}"
}

resource "aws_sns_topic_subscription" "emails" {
  for_each = toset(var.sns_emails)

  topic_arn = aws_sns_topic.this.arn
  protocol  = "email"
  endpoint  = each.value
}

resource "aws_sns_topic_policy" "allow_events" {
  arn = aws_sns_topic.this.arn

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid       = "AllowEventBridgePublish"
        Effect    = "Allow"
        Principal = { Service = "events.amazonaws.com" }
        Action    = "sns:Publish"
        Resource  = aws_sns_topic.this.arn
      }
    ]
  })
}

resource "aws_iam_role" "task_execution_role" {
  name = "${var.environment}-${var.name}-exec-role-${substr(md5(var.ecr_image_url), 0, 6)}"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRole"
        Effect = "Allow"
        Principal = {
          Service = "ecs-tasks.amazonaws.com"
        }
      }
    ]
  })
}

resource "aws_iam_role_policy_attachment" "exec_attach" {
  role       = aws_iam_role.task_execution_role.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}

resource "aws_iam_role" "task_role" {
  name = "${var.environment}-${var.name}-task-role-${substr(md5(var.ecr_image_url), 0, 6)}"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRole"
        Effect = "Allow"
        Principal = {
          Service = "ecs-tasks.amazonaws.com"
        }
      }
    ]
  })
}

resource "aws_iam_role_policy_attachment" "task_s3_full_access" {
  role       = aws_iam_role.task_role.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonS3FullAccess"
}

resource "aws_iam_role_policy_attachment" "task_dynamodb_full_access" {
  role       = aws_iam_role.task_role.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonDynamoDBFullAccess"
}

resource "aws_iam_role_policy_attachment" "task_lambda_full_access" {
  role       = aws_iam_role.task_role.name
  policy_arn = "arn:aws:iam::aws:policy/AWSLambda_FullAccess"
}

resource "aws_cloudwatch_log_group" "this" {
  name              = "/ecs/${var.environment}-${var.name}-ai-monitor"
  retention_in_days = 7
}

resource "aws_ecs_task_definition" "this" {
  family                   = "${var.environment}-${var.name}-ai-monitor"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = tostring(var.cpu)
  memory                   = tostring(var.memory)
  execution_role_arn       = aws_iam_role.task_execution_role.arn
  task_role_arn            = aws_iam_role.task_role.arn

  container_definitions = jsonencode([
    {
      name      = "${var.environment}-${var.name}-ai-monitor"
      image     = var.ecr_image_url
      essential = true
      portMappings = [
        {
          containerPort = var.container_port
          hostPort      = var.container_port
          protocol      = "tcp"
        }
      ]

      environment = concat([
        for k, v in var.env_vars : {
          name  = k
          value = v
        }

        ], [{
          name  = "AWS_TARGET_GROUP"
          value = aws_lb_target_group.this.arn
      }])

      logConfiguration = {
        logDriver = "awslogs"
        options = {
          awslogs-group         = aws_cloudwatch_log_group.this.name
          awslogs-region        = data.aws_region.current.region
          awslogs-stream-prefix = "${var.environment}-${var.name}"
        }
      }
    }
  ])
}

resource "aws_lb_target_group" "this" {
  name        = "${var.environment}-${var.name}-tg-${substr(md5(var.ecr_image_url), 0, 6)}"
  port        = var.container_port
  protocol    = "HTTP"
  vpc_id      = var.vpc_id
  target_type = "ip"

  health_check {
    path                = "/"
    interval            = 30
    healthy_threshold   = 2
    unhealthy_threshold = 2
    timeout             = 5
  }
}


resource "aws_lb_listener_rule" "this" {
  listener_arn = aws_lb_listener.https.arn
  priority     = var.alb_rule_priority

  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.this.arn
  }

  condition {
    host_header {
      values = [local.ai_monitor_host]
    }
  }

  condition {
    path_pattern {
      values = ["/*"]
    }
  }
}

# Create HTTPS listener when a certificate ARN is provided
resource "aws_lb_listener" "https" {
  load_balancer_arn = var.alb_arn
  port              = var.listener_port
  protocol          = "HTTPS"
  certificate_arn   = var.certificate_arn

  default_action {
    type = "fixed-response"
    fixed_response {
      content_type = "text/plain"
      message_body = "ai-monitor listener (HTTPS)"
      status_code  = "200"
    }
  }
}

resource "aws_route53_record" "ai_monitor" {
  provider = aws.main

  zone_id = var.route53_zone_id
  ttl     = 60
  name    = local.ai_monitor_host
  type    = "CNAME"
  records = [data.aws_lb.this.dns_name]

  depends_on = [aws_lb_listener_rule.this]
}

resource "aws_iam_role" "events_run_task" {
  name = "${var.environment}-${var.name}-events-run-task-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action    = "sts:AssumeRole"
        Effect    = "Allow"
        Principal = { Service = "events.amazonaws.com" }
      }
    ]
  })
}

resource "aws_iam_role_policy" "events_run_task_policy" {
  name = "${var.environment}-${var.name}-events-run-task-policy"
  role = aws_iam_role.events_run_task.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "ecs:RunTask",
          "ecs:StopTask",
          "iam:PassRole"
        ]
        Resource = "*"
      },
      {
        Effect   = "Allow"
        Action   = ["iam:PassRole"]
        Resource = [aws_iam_role.task_execution_role.arn]
      }
    ]
  })
}

resource "aws_cloudwatch_event_rule" "schedule" {
  name                = "${var.environment}-${var.name}-ai-monitor-schedule"
  schedule_expression = var.schedule_cron
}

resource "aws_cloudwatch_event_target" "schedule_target" {
  rule     = aws_cloudwatch_event_rule.schedule.name
  arn      = var.ecs_cluster_arn
  role_arn = aws_iam_role.events_run_task.arn

  ecs_target {
    task_definition_arn = aws_ecs_task_definition.this.arn
    task_count          = 1
    launch_type         = "FARGATE"

    network_configuration {
      subnets         = var.subnets
      security_groups = var.security_groups
    }
  }
}




# Publish to SNS when tasks stop with a non-zero exit code
resource "aws_cloudwatch_event_rule" "task_stopped_nonzero" {
  name = "${var.environment}-${var.name}-tests-stopped-nonzero"

  event_pattern = jsonencode({
    source        = ["aws.ecs"],
    "detail-type" = ["ECS Task State Change"],
    detail = {
      lastStatus          = ["STOPPED"],
      stopCode            = [{ "anything-but" = ["0"] }]
      "taskDefinitionArn" = [aws_ecs_task_definition.this.arn]
    }
    }
  )
}

resource "aws_cloudwatch_event_target" "task_stop_to_sns" {
  rule = aws_cloudwatch_event_rule.task_stopped_nonzero.name
  arn  = aws_sns_topic.this.arn
}
