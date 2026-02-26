data "aws_caller_identity" "current" {}

module "vpc" {
  source = "../../modules/vpc"

  vpc_cidr           = var.vpc_cidr
  private_subnets    = var.private_subnets
  public_subnets     = var.public_subnets
  availability_zones = var.availability_zones
  region             = var.region
  environment        = var.environment
  name               = var.name
  nat_ha             = var.nat_ha
  additional_tags    = var.additional_tags
  endpoint_config = {
    s3 = {
      service_name  = "com.amazonaws.${var.region}.s3"
      endpoint_type = "Gateway"
    }
  }
}

module "acm" {
  source = "../../modules/acm"

  acm_domain_name = "*.onteammateai.com"
  environment     = var.environment
  name            = var.name
  additional_tags = var.additional_tags
}

module "acm_validation" {
  source                    = "../../modules/acm_validation"
  domain_validation_options = module.acm.domain_validation_options
  zone_id                   = "Z103878220CSPR27K8YKB"
  certificate_arn           = module.acm.certificate_arn
}

### Disable VPN temporarily to avoid extra costs ###

# module "vpn" {
#   source = "../../modules/vpn"

#   environment        = var.environment
#   name               = var.name
#   vpn_server_acm_certificate_arn = module.acm.certificate_arn
#   vpc_id = module.vpc.vpc_id
#   subnet_id = module.vpc.subnet_ids_private[0]
#   security_group_id = module.security_groups.security_group_info["vpn_security_group"].id
#   target_network_cidr = var.vpc_cidr
#   client_cidr = var.vpn_clients_cidr_block
#   aws_client_vpn_portal_saml_application_arn    = var.aws_client_vpn_portal_saml_application_arn
#   aws_client_vpn_saml_application_arn           = var.aws_client_vpn_saml_application_arn
# }

module "ecr" {
  source = "../../modules/ecr"

  scan_on_push = true
  repositories = ["qc/api", "qc/frontend", "qc/docs", "qc/ai-tests"]

  additional_tags = var.additional_tags
}


module "iam" {
  source = "../../modules/iam"

  minimum_password_length = 12
  openid_url              = "https://token.actions.githubusercontent.com"
  openid_audience_id      = "sts.amazonaws.com"
  open_id_thumbprint      = "d89e3bd43d5d909b47a18977aa9d5ce36cee184c"
  OIDC_audience           = "sts.amazonaws.com"
  github_org              = "TeammateAI"
  github_repos            = ["tai-quality-and-compliance"]
}



module "security_groups" {
  source = "../../modules/security_group"

  vpc_id = module.vpc.vpc_id
  security_group = {
    "ecs_security_group" = {
      name        = "${var.environment}-${var.name}-ecs-sg"
      description = "ECS security group"
      ingress_rules = [
        {
          from_port   = 8000 # Backend Traffic
          to_port     = 8000
          protocol    = "tcp"
          cidr_blocks = [var.vpc_cidr]
        },
        {
          from_port   = 80 # Frontend Traffic
          to_port     = 80
          protocol    = "tcp"
          cidr_blocks = [var.vpc_cidr]
        },
        {
          from_port   = 9999                # ai monitor
          to_port     = 9999
          protocol    = "tcp"
          cidr_blocks = [var.vpc_cidr]
        },
      ]
      egress_rules = [
        {
          from_port   = 0
          to_port     = 0
          protocol    = "-1"
          cidr_blocks = ["0.0.0.0/0"]
        },
      ]
    },
    "rds_security_group" = {
      name        = "${var.environment}-${var.name}-rds-sg"
      description = "RDS security group"
      ingress_rules = [
        {
          from_port   = 5432
          to_port     = 5432
          protocol    = "tcp"
          cidr_blocks = [var.vpc_cidr] # VPC cidr
        },
        {
          from_port   = 5432
          to_port     = 5432
          protocol    = "tcp"
          cidr_blocks = ["98.84.212.204/32"]
        },
      ]
      egress_rules = [
        {
          from_port   = 80
          to_port     = 80
          protocol    = "tcp"
          cidr_blocks = ["0.0.0.0/0"] # For RDS Updates
        },
        {
          from_port   = 443
          to_port     = 443
          protocol    = "tcp"
          cidr_blocks = ["0.0.0.0/0"] # For RDS Updates
        },
      ]
    },
    "ecs_load_balancer_security_group" = {
      name        = "${var.environment}-${var.name}-ecs-alb-sg"
      description = "ECS ALB security group"
      ingress_rules = [
        {
          from_port   = 80
          to_port     = 80
          protocol    = "tcp"
          cidr_blocks = ["0.0.0.0/0"] # All HTTP
        },
        {
          from_port   = 443
          to_port     = 443
          protocol    = "tcp"
          cidr_blocks = ["0.0.0.0/0"] # All HTTPS
        },
        {
          from_port   = 1443
          to_port     = 1443
          protocol    = "tcp"
          cidr_blocks = ["0.0.0.0/0"] # All HTTPS
        }
      ]
      egress_rules = [
        {
          from_port   = 0
          to_port     = 0
          protocol    = "-1"
          cidr_blocks = ["0.0.0.0/0"]
        },
      ]
    },
    "ec2_security_group" = {
      name        = "${var.environment}-${var.name}-bastion-sg"
      description = "Amazon EC2 bastion security group"
      ingress_rules = [
        {
          from_port   = 22
          to_port     = 22
          protocol    = "tcp"
          cidr_blocks = ["0.0.0.0/0"] # SSH
        }
      ]
      egress_rules = [
        {
          from_port   = 0
          to_port     = 0
          protocol    = "-1"
          cidr_blocks = ["0.0.0.0/0"]
        },
      ]
    },
    # "lambda_security_group" = {
    #   name        = "${var.environment}-lambda-sg"
    #   description = "Lambda security group"
    #   ingress_rules = [
    #     {
    #       from_port   = 443
    #       to_port     = 443
    #       protocol    = "tcp"
    #       cidr_blocks = ["0.0.0.0/0"]
    #     }
    #   ]
    #   egress_rules = [
    #     {
    #       from_port   = 0
    #       to_port     = 65535
    #       protocol    = "tcp"
    #       cidr_blocks = ["0.0.0.0/0"]
    #     },
    #   ]
    # },
    "vpn_security_group" = {
      name        = "${var.environment}-${var.name}-vpn-sg"
      description = "Amazon EC2 bastion security group"
      ingress_rules = [
        {
          from_port   = 443
          to_port     = 443
          protocol    = "tcp"
          cidr_blocks = ["0.0.0.0/0"] # Allow incoming ovpn traffic on port 443
        }
      ]
      egress_rules = [
        {
          from_port   = 0
          to_port     = 0
          protocol    = "-1"
          cidr_blocks = ["0.0.0.0/0"]
        },
      ]
    },

  }
  additional_tags = var.additional_tags
}


module "ec2_bastion" {
  source = "../../modules/ec2_bastion"

  region                 = var.region
  environment            = var.environment
  name                   = var.name
  subnet_id              = module.vpc.subnet_ids_public[0]
  vpc_security_group_ids = [module.security_groups.security_group_info["ec2_security_group"].id]
  ami_id                 = "ami-0bade3941f267d2b8" # use this ami for us-east-1 ami-071226ecf16aa7d96
  instance_type          = "t2.micro"
  volume_size            = 30
  route53_zone_name      = "onteammateai.com"
  route53_zone_id        = "Z103878220CSPR27K8YKB"

  # Add developers keys as needed for access to VPC resources through the bastion via SSH
  authorized_keys = [
    "ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAABAQC2a2IGeKpouphOLXuyhcxHgZ3q/5ONkaPlXtswAGXP+yqbn9NF3EzwG6pMO4vi34d4OvQATUwTlfa7aRB5s7zfYK7PfONu5PZd0HtaNuSrSLlB0+hvq8B4t96H0NMgOuW4+eKtUkaDy3jYPGFw1tTFmlRYrqFNobD7DroNcnVq5Y0X3jByeuxLDqCjG+H9gy6UxvRqQgplnsmeKI1vEAWe7QFiu5sN4AKXGLXRMSloJuW858U9+Y9SM+fnE2pv2kYNdd0CV5eLhydPm7zu2VbhNrZli3zIkfsT3vSfkvxC+I0acTbge49sk+HHzuOyhaBrVZ2G4E2CELzix2ofUGqD mohamedinjed.mansouri@infor.com",
    "ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAACAQDqhBQkbmPnFeYQC9Zt9dOQA1qH8Nu09Gv0MSef6nwcX2OaPqiIA+t79edsNJPrMZ0Gjc9guLsaFaDJwB/o20NebA0t0g83jbIYE/PoKWLsLpOg0QAYQl7TfgYFchc6zNWaYPNh5PotMJB8elUI52yrA5aIiNHAI9v2OXqq9hCde/g/jE0ltX5C5W7VunnCev2uuBEj5Qm5bU/DgYT8o1KYuX82RCJ6at1XdIwCs3phg2cKqFpQhOiYnrTZWyg+vJACMcQmBPCcvBwPO0nMZwUiZevIAmMPpOPUmzzK/ZlO+DuNMoMOR/5A3esCjJAY2MvxJBTBlyLBLqLZol2s+KC9Kgem49fyNaGeFLb3hsbCYb1SZ9bhKB+JktNy2AodJlnxeTJXhD2VBixnt2QuK/zjvpl9TSHMOO4jCyNQrhzVgVU0KclLui93DRvdxe2qTtnXWzT65N+AjwlXNWN3621pdm/iPWfHWVwIPtV2MtIiW8YJQtYL+rgBlyS5Os/C1Pv60Nkvhz/E+eUxgSAwJFPFOAi5xhGxfTOxV9j7rQoFUJklVUdevpShPX+Y185whLXJfFaP+3LNBhkBXG08DwicbGWkX2QxK6CPFABvtX/RtboqRSiYGzzZ0c/UzrfBLmfBOTYV/fROrmBpzZyuTpPk8OaxbJVuys20VAMf4VV7GQ== samirhassen@Royals-MacBook-Pro.local",
    "ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAACAQCW9lacNc78wG+by1x5bpL4wp3RU1TevLC6M9QJNxSw7yPSaYfcGuk+vS8eSqCn4f19ps6cDtr1IElTzOMb8evRdHJuF10U/9f8ux95p7i2A8Q910x6P6JYtWLTeGIfdtNxemDAxK5V5A6NCSBiIMoQuPK9kuhTYlTX1G59VaD9/80a+jTIq55i6HNcxCxV5k0ZanwBQgvM8lYAmmbcyiPj+mlN4C1m6vMcee5NdEqRKqXd6pd012wRPykerUGbwMoE7NdCjt+2OpYoXJPo+UQNulvOn+qJuMaJh14fAByP+JUt0HZhvdJegenX60WkzJGwWKHre+lCT0YFkxq9FXJJA608MuLzPhRBdTDIS9IXPkrd7Uq5xArOyduS6td600d1f0fLN+5mVCEY5wSSte27VKu0lMf3dY48ClIch1Mc4of7lirTgcHWBDldpjSdA/qfug1RqfDLLWMyZXbyPVC3nFIRmmu0lgiGkRimGseWjIWOAMZXniUna6uzw7HjM1YRVuT81+/tDQsWeK+6tDw4pl6+fubJDTMU9Xql//qgtogr/2RY2cVot7fQ0UJzvkIk4yKNm8k1Axw9jXPDMjeTpFPbrTqwpI0yNOXl94tA2dfQbjFDQHTyjiQQ9EmfARPex1S+r0EEMRN5z286yc2wrd3Y8+j2Do31p5utxodCgQ== hamzaarshad@Hamzas-MacBook-Pro.local",
  ]

  additional_tags = var.additional_tags
}

module "s3" {
  source = "../../modules/s3"

  environment = var.environment
  name        = var.name
  buckets = {
    "qc-documents" = {
      versioning = false
      public     = false
    },
    "qc-pdf-parser" = {
      versioning = false
      public     = false
    },
    "qc-exports" = {
      versioning = false
      public     = false
    },
  }
  additional_tags = var.additional_tags
}

# module "ses" {
#   source = "../../modules/ses"

#   environment     = var.environment
#   name            = var.name
#   domain          =  "${var.environment}-${var.name}.onteammateai.com"
#   route53_zone_id = "Z103878220CSPR27K8YKB"

#   additional_tags = var.additional_tags
# }

module "secret_manager" {
  source = "../../modules/secrets_manager"

  environment = var.environment
  region      = var.region
  name        = var.name

  recovery_window_in_days = 7
  policy = jsonencode({
    "Version" : "2012-10-17",
    "Statement" : [
      {
        "Effect" : "Allow",
        "Principal" : {
          "AWS" : "arn:aws:iam::${data.aws_caller_identity.current.id}:root"
        },
        "Action" : "secretsmanager:GetSecretValue",
        "Resource" : "*"
      }
    ]
  })

  additional_tags = var.additional_tags
}

data "aws_secretsmanager_secret_version" "secret_version" {
  secret_id = module.secret_manager.secret_id
}

# data "aws_secretsmanager_secret_version" "smtp_creds_version" {
#   secret_id = module.ses.smtp_secret_id
# }

locals {
  secrets = jsondecode(data.aws_secretsmanager_secret_version.secret_version.secret_string)
  # smtp_creds  = jsondecode(data.aws_secretsmanager_secret_version.smtp_creds_version.secret_string)
}

module "rds" {
  source = "../../modules/rds"

  allocated_storage               = 20
  max_allocated_storage           = 80
  identifier                      = "${var.environment}-${var.name}-rds"
  storage_type                    = "gp3"
  engine                          = "postgres"
  engine_version                  = "16.8"
  instance_class                  = "db.t3.micro"
  db_name                         = var.name
  db_username                     = local.secrets["POSTGRES_USER"]
  db_password                     = local.secrets["POSTGRES_PASSWORD"]
  parameter_group_name            = "default.postgres16"
  environment                     = var.environment
  name                            = var.name
  vpc_id                          = module.vpc.vpc_id
  subnet_ids                      = module.vpc.subnet_ids_private
  backup_window                   = "01:00-03:00"
  enabled_cloudwatch_logs_exports = ["postgresql", "upgrade"]
  backup_retention_period         = "7"
  cidr_block                      = var.vpc_cidr
  vpc_security_group_ids          = [module.security_groups.security_group_info["rds_security_group"].id]
  publicly_accessible             = false

  additional_tags = var.additional_tags
}

module "rds_monitoring" {
  source = "../../modules/rds_monitoring"

  name        = var.name
  environment = var.environment
  region      = var.region

  db_instance_identifier = module.rds.identifier

  additional_tags = var.additional_tags
}



module "ecs" {
  source = "../../modules/ecs"

  subnet_ids_private      = module.vpc.subnet_ids_private
  public_subnet_ids       = module.vpc.subnet_ids_public
  security_group_id       = module.security_groups.security_group_info["ecs_security_group"].id
  vpc_id                  = module.vpc.vpc_id
  environment             = var.environment
  region                  = var.region
  name                    = var.name
  route53_zone_name       = "onteammateai.com"
  route53_zone_id         = "Z103878220CSPR27K8YKB"
  lb_internal             = false
  alb_tls_cert_arn        = module.acm.certificate_arn
  account_id              = data.aws_caller_identity.current.account_id
  log_retention_in_days   = 7
  env_in_header_condition = true
  idle_timeout            = 600
  vpc_cidr                = var.vpc_cidr

  # ALB Configurations
  alb_security_groups = [module.security_groups.security_group_info["ecs_load_balancer_security_group"].id]

  # One-off task for migrations
  init_containers = []

  # ECS Task & Service Configuration
  containers = [
    {
      name   = "api"
      image  = "${data.aws_caller_identity.current.account_id}.dkr.ecr.${var.region}.amazonaws.com/qc/api:latest"
      cpu    = 512
      memory = 1024
      port   = 8000
      environment = [
        { name = "NODE_ENV", value = "production" },
        { name = "API_NAME", value = "Quality and Compliance" },
        { name = "API_HOST", value = "0.0.0.0" },
        { name = "PORT", value = "8000" },
        { name = "DB_HOST", value = module.rds.rds_address },
        { name = "DB_PORT", value = "5432" },
        { name = "DB_USERNAME", value = local.secrets["POSTGRES_USER"] },
        { name = "DB_PASSWORD", value = local.secrets["POSTGRES_PASSWORD"] },
        { name = "DB_DATABASE", value = module.rds.db_name },
        { name = "SECRET", value = local.secrets["JWT_SECRET"] },
        { name = "SALT_ROUNDS", value = "10" },
        { name = "JWT_ACCESS_EXPIRATION", value = "5m" },
        { name = "JWT_REFRESH_SHORT_EXPIRATION", value = "15m" },
        { name = "JWT_REFRESH_LONG_EXPIRATION", value = "7d" },
        { name = "VERIFICATION_TOKEN_EXPIRATION_HOURS", value = "24" },
        { name = "MFA_REQUIRED", value = true },
        { name = "DEVICE_VERIFICATION_REQUIRED", value = true },
        { name = "AUTH_SESSION_TOKEN_EXPIRATION", value = "10m" },
        { name = "PASSWORD_RESET_EXPIRATION_MINUTES", value = "60" },
        { name = "USER_MAX_SMS_MFA_METHODS", value = "3" },
        { name = "SMS_OTP_VALIDITY_MINUTES", value = "10" },
        { name = "THROTTLER_TTL", value = "60" },
        { name = "THROTTLER_LIMIT", value = "10" },
        { name = "PASSWORD_MIN_LENGTH", value = "12" },
        { name = "PASSWORD_HISTORY_LIMIT", value = "10" },
        { name = "PASSWORD_EXPIRATION_DAYS", value = "90" },
        { name = "MAX_FAILED_LOGIN_ATTEMPTS", value = "10" },
        { name = "DEBUG", value = "false" },
        { name = "LOOPS_API_KEY", value = local.secrets["LOOPS_API_KEY"] },
        { name = "TWILIO_ACCOUNT_SID", value = local.secrets["TWILIO_ACCOUNT_SID"] },
        { name = "TWILIO_AUTH_TOKEN", value = local.secrets["TWILIO_AUTH_TOKEN"] },
        { name = "TWILIO_API_KEY", value = local.secrets["TWILIO_API_KEY"] },
        { name = "TWILIO_API_SECRET", value = local.secrets["TWILIO_API_SECRET"] },
        { name = "TWILIO_VERIFY_SERVICE_SID", value = local.secrets["TWILIO_VERIFY_SERVICE_SID"] },
        { name = "LOOPS_DEVICE_VERIFICATION_TEMPLATE_ID", value = local.secrets["LOOPS_DEVICE_VERIFICATION_TEMPLATE_ID"] },
        { name = "LOOPS_EMAIL_VERIFICATION_TEMPLATE_ID", value = local.secrets["LOOPS_EMAIL_VERIFICATION_TEMPLATE_ID"] },
        { name = "LOOPS_PASSWORD_RESET_TEMPLATE_ID", value = local.secrets["LOOPS_PASSWORD_RESET_TEMPLATE_ID"] },
        { name = "LOOPS_DISPOSITION_PDF_EMAIL_TEMPLATE_ID", value = local.secrets["LOOPS_DISPOSITION_PDF_EMAIL_TEMPLATE_ID"] },
        { name = "LOOPS_NOTIFICATION_TEMPLATE_ID", value = local.secrets["LOOPS_NOTIFICATION_TEMPLATE_ID"] },
        { name = "LOOPS_SECURITY_NOTIFICATION_TEMPLATE_ID", value = local.secrets["LOOPS_SECURITY_NOTIFICATION_TEMPLATE_ID"] },
        { name = "CORS_ORIGIN", value = "https://${var.environment}-${var.name}-frontend.onteammateai.com" },
        { name = "FRONTEND_URL", value = "https://${var.environment}-${var.name}-frontend.onteammateai.com" },
        { name = "BACKEND_URL", value = "https://${var.environment}-${var.name}-api.onteammateai.com" },
        { name = "ML_PIPELINE_ENDPOINT", value = "${module.pdf_parser.api_handler_function_url}jobs" }, # the var has a trailing slash
        { name = "AWS_S3_DOCUMENTS_BUCKET", value = "${var.environment}-${var.name}-pdf-parser" },      # "dev-qc-pdf-parser"
        { name = "AWS_S3_EXPORTS_BUCKET", value = "${var.environment}-${var.name}-exports" },           # "dev-qc-exports"
        { name = "AWS_REGION", value = var.region },
        { name = "GEMINI_API_KEY", value = local.secrets["GEMINI_API_KEY"] },
        { name = "LAMBDA_LOG_GROUP_NAMES", value = join(",", module.pdf_parser.lambda_log_group_names) }
      ]
      port_mapping = [
        {
          containerPort = 8000
          hostPort      = 8000
        }
      ]
      log_stream_name      = "api"
      health_check_path    = "/health"
      enable_load_balancer = true
      desired_count        = 1
    },
    {
      name   = "frontend"
      image  = "${data.aws_caller_identity.current.account_id}.dkr.ecr.${var.region}.amazonaws.com/qc/frontend:latest"
      cpu    = 512
      memory = 1024
      port   = 80
      environment = [
        { name = "API_URL", value = "https://${var.environment}-${var.name}-api.onteammateai.com" },
      ]
      port_mapping = [
        {
          containerPort = 80
          hostPort      = 80
        }
      ]
      log_stream_name      = "frontend"
      health_check_path    = "/"
      enable_load_balancer = true
      desired_count        = 1
    },
    {
      name   = "docs"
      image  = "${data.aws_caller_identity.current.account_id}.dkr.ecr.${var.region}.amazonaws.com/qc/docs:latest"
      cpu    = 256
      memory = 512
      port   = 8000
      environment = [
        { name = "API_NAME", value = "Q&C Docs" },
        { name = "API_HOST", value = "0.0.0.0" },
        { name = "API_PORT", value = 8000 },
        { name = "DOCS_LOGIN", value = local.secrets["DOCS_LOGIN"] },
        { name = "DOCS_PASSWORD", value = local.secrets["DOCS_PASSWORD"] },
      ]
      port_mapping = [
        {
          containerPort = 8000
          hostPort      = 8000
        }
      ]
      log_stream_name      = "docs"
      health_check_path    = "/"
      enable_load_balancer = true
      desired_count        = 1
    }

  ]

  additional_tags = var.additional_tags
}

module "ecs_monitoring" {
  source = "../../modules/ecs_monitoring"

  name        = var.name
  environment = var.environment
  region      = var.region

  cluster_arn   = module.ecs.ecs_cluster_arn
  service_names = module.ecs.ecs_service_names
  alb_arn       = module.ecs.alb_arn

  enable_alb_widgets = true

  additional_tags = var.additional_tags
}

# module "shutdown_lambda" {
#   source = "../../modules/hibernation_scheduler"

#   name        = var.name
#   environment = var.environment

#   environment_variables = {
#     ENVIRONMENT_NAME = var.environment
#     SHUTDOWN_ECS  = "false"
#     SHUTDOWN_RDS  = "false"
#     SHUTDOWN_EC2  = "false"
#     SHUTDOWN_EIPS = "false"
#     SHUTDOWN_NAT  = "false"
#     SHUTDOWN_VPN  = "false"
#     SHUTDOWN_ALB  = "false"

#     R53_ZONE_ID        = "Z103878220CSPR27K8YKB"
#     ECS_CLUSTER        = module.ecs.ecs_cluster_arn
#     ECS_SERVICES       = join(",", module.ecs.ecs_service_names)
#     RDS_INSTANCES      = module.rds.identifier
#     EC2_INSTANCES      = module.ec2_bastion.bastion_instance_id
#     EIP_ALLOCATION_IDS = join(",", concat([module.ec2_bastion.bastion_eip_allocation_id], module.vpc.nat_eip_allocation_ids))
#     NAT_GATEWAY_IDS    = join(",", module.vpc.nat_gateway_ids)
#     # VPN_ENDPOINT_IDS   = ""  # VPN disabled
#     ALB_ARNs = module.ecs.alb_arn

#   }

#   shutdown_schedule_expression = "cron(0 4 * * ? *)"       # Daily 04:00 UTC (20:00 US Pacific to keep env up longer)
#   wakeup_schedule_expression   = "cron(0 9 ? * MON-FRI *)" # Only Monday to Friday at 09:00 UTC

#   apigw_custom_domains = [
#     for svc in module.ecs.ecs_service_names :
#     "${var.environment}-${var.name}-${svc}.onteammateai.com"
#   ]

#   certificate_arn = module.acm.certificate_arn

#   additional_tags = var.additional_tags
# }

module "sqs" {
  source = "../../modules/sqs"
  region = var.region

  queues = {
    "dev-qc-notifications.fifo" = {
      fifo                        = true # optional; inferred from .fifo
      content_based_deduplication = true
      max_receive_count           = 7
      visibility_timeout_seconds  = 120
      dlq_suffix                  = "-dlq"
      tags                        = var.additional_tags
    }
  }
}
module "pdf_parser" {
  source = "../../modules/pdf_parser"

  name        = var.name
  environment = var.environment
  region      = var.region

  ddb_table_name = "jobs-table"
  bucket_name    = "${var.environment}-${var.name}-pdf-parser" # "dev-qc-pdf-parser"
  gemini_api_key = local.secrets["GEMINI_API_KEY"]

  additional_tags = var.additional_tags
}

module "pdf_parser_monitoring" {
  source = "../../modules/pdf_parser_monitoring"

  name        = var.name
  environment = var.environment
  region      = var.region

  state_machine_arn     = module.pdf_parser.ocr_llm_state_machine_arn
  dynamodb_table_name   = module.pdf_parser.jobs_table_name
  lambda_function_names = module.pdf_parser.lambda_function_names

  additional_tags = var.additional_tags
}


module "ai_monitor" {
  source = "../../modules/ai-monitor"

  ecs_cluster_arn = module.ecs.ecs_cluster_arn
  alb_arn         = module.ecs.alb_arn
  route53_zone_name = "onteammateai.com"
  route53_zone_id   = "Z103878220CSPR27K8YKB"
  host_name         = "ai-monitor"
  certificate_arn = module.acm.certificate_arn
  listener_port   = 1443
  environment     = var.environment
  name            = var.name
  sns_emails      = ["injedm@gmail.com"]
  ecr_image_url   = "${data.aws_caller_identity.current.account_id}.dkr.ecr.${var.region}.amazonaws.com/qc/ai-tests:latest"
  schedule_cron   = "cron(0 12 * * ? *)" # daily at 12:00 UTC
  vpc_id          = module.vpc.vpc_id
  subnets         = module.vpc.subnet_ids_private
  security_groups = [module.security_groups.security_group_info["ecs_security_group"].id]
  container_port  = 9999
  desired_count   = 1
  alb_rule_priority = 1200
  alb_security_group_id = module.security_groups.security_group_info["ecs_load_balancer_security_group"].id
  env_vars = {
    AWS_REGION = var.region,
    USE_NGROK = "false",
    WEBHOOK_URL = "ai-monitor-webhook-url-placeholder",
    WEBHOOK_PUBLIC_URL = "https://${var.environment}-${var.name}-ai-monitor.onteammateai.com:1443/",
    PYTEST_HTTPSERVER_PORT = "9999",
    BUCKET_NAME = "${var.environment}-${var.name}-pdf-parser",
    JOBS_TABLE_NAME = module.pdf_parser.jobs_table_name,
    API_BASE_URL = module.pdf_parser.api_handler_function_url,
  }
}
