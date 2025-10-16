resource "aws_dynamodb_table" "jobs" {
  name         = "${var.environment}-${var.name}-${var.ddb_table_name}"
  billing_mode = "PAY_PER_REQUEST"

  hash_key = "jobId"

  attribute {
    name = "jobId"
    type = "S"
  }

  # Nice-to-haves—safe in prod and LocalStack
  server_side_encryption {
    enabled = true
  }

  point_in_time_recovery {
    enabled = true
  }

  tags = merge(
    var.additional_tags,
    {
      Name = "${var.environment}-${var.name}-${var.ddb_table_name}"
    }
  )
}