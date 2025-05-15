resource "aws_lb" "this" {
  name               = "${var.environment}-${var.name}-alb"
  internal           = var.lb_internal
  load_balancer_type = "application"
  security_groups    = var.alb_security_groups
  subnets            = var.public_subnet_ids
  idle_timeout       = var.idle_timeout
}

resource "aws_lb_target_group" "this" {
  for_each = { for container in var.containers : container.name => container if container.enable_load_balancer == true }

  name        = "${var.environment}-${var.name}-${each.key}-tg"
  port        = each.value.port
  protocol    = "HTTP"
  vpc_id      = var.vpc_id
  target_type = "ip"

  health_check {
    path = each.value.health_check_path
  }
}

resource "aws_alb_listener" "http" {
  load_balancer_arn = aws_lb.this.arn
  port              = 80
  protocol          = "HTTP"

  default_action {
    type = "redirect"

    redirect {
      port        = 443
      protocol    = "HTTPS"
      status_code = "HTTP_301"
    }
  }
}

resource "aws_alb_listener" "https" {
  load_balancer_arn = aws_lb.this.arn
  port              = 443
  protocol          = "HTTPS"

  ssl_policy      = "ELBSecurityPolicy-2016-08"
  certificate_arn = var.alb_tls_cert_arn

  default_action {
    type = "fixed-response"

    fixed_response {
      content_type = "text/plain"
      message_body = "404: Not Found"
      status_code  = "404"
    }
  }
}

resource "aws_lb_listener_rule" "this" {
  for_each = { for container in var.containers : container.name => container if container.enable_load_balancer == true }

  listener_arn = aws_alb_listener.https.arn
  # priority     = 100 + index(keys({ for container in var.containers : container.name => container if container.enable_load_balancer == true }), each.key)
  priority = 100 + index([for container in var.containers : container.name if container.enable_load_balancer],each.value.name)
  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.this[each.key].arn
  }

  # Apply IP address condition for restricted services
  dynamic "condition" {
    for_each = contains(["sentiment", "summarizer", "recon"], each.key) ? [1] : []
    content {
      source_ip {
        values = [var.vpc_cidr, "31.61.241.153/32"]
      }
    }
  }

  condition {
    host_header {
      values = [
        "${var.env_in_header_condition ? "${var.environment}-${var.name}-" : ""}${each.key}.${var.route53_zone_name}"
      ]
    }
  }
}

resource "aws_route53_record" "alb_host_headers" {
  provider = aws.main

  for_each = { for container in var.containers : container.name => container if container.enable_load_balancer == true }

  zone_id    = var.route53_zone_id
  ttl        = 60
  name       = "${var.env_in_header_condition ? "${var.environment}-${var.name}-" : ""}${each.key}.${var.route53_zone_name}"
  type       = "CNAME"
  records    = [aws_lb.this.dns_name]
  depends_on = [aws_lb_listener_rule.this]
}