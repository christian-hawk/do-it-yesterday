resource "aws_db_subnet_group" "rds" {
  name       = "rds-${var.environment}-${var.db_name}-subnet-group"
  subnet_ids = var.subnet_ids

  tags = merge({
    "Name" = "${var.environment}-${var.name}-subnet-group"
  }, var.additional_tags)
}

resource "aws_db_instance" "this" {
  db_subnet_group_name            = aws_db_subnet_group.rds.id
  vpc_security_group_ids          = var.vpc_security_group_ids
  allocated_storage               = var.allocated_storage
  max_allocated_storage           = var.max_allocated_storage
  storage_type                    = var.storage_type
  engine                          = var.engine
  engine_version                  = var.engine_version
  allow_major_version_upgrade     = var.allow_major_version_upgrade
  auto_minor_version_upgrade      = var.auto_minor_version_upgrade
  instance_class                  = var.instance_class
  db_name                         = var.db_name
  identifier                      = var.identifier
  publicly_accessible             = var.publicly_accessible
  username                        = var.db_username
  password                        = var.db_password
  parameter_group_name            = var.parameter_group_name
  skip_final_snapshot             = true
  backup_window                   = var.backup_window
  enabled_cloudwatch_logs_exports = var.enabled_cloudwatch_logs_exports
  backup_retention_period         = var.backup_retention_period
  deletion_protection             = true
  storage_encrypted               = true

  tags = merge({
    "Name" = "${var.environment}-${var.name}-rds"
  }, var.additional_tags)
}
