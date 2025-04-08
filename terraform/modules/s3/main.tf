locals {
  bucket_map = { for name, config in var.buckets : "${var.environment}-${name}" => config }
}

resource "aws_s3_bucket" "buckets" {
  for_each = local.bucket_map
  bucket   = each.key

  tags = merge({
    "Name" = each.key
  }, var.additional_tags)
}

resource "aws_s3_bucket_versioning" "bucket_versioning" {
  for_each = { for name, config in local.bucket_map : name => config if config.versioning }

  bucket = each.key
  versioning_configuration {
    status = "Enabled"
  }
  depends_on = [aws_s3_bucket.buckets]
}

resource "aws_s3_bucket_public_access_block" "public_access_block" {
  for_each = { for name, config in local.bucket_map : name => config if config.public }

  bucket = each.key

  block_public_acls       = false
  block_public_policy     = false
  ignore_public_acls      = false
  restrict_public_buckets = false
  depends_on              = [aws_s3_bucket.buckets]
}

data "aws_iam_policy_document" "s3_policy" {
  for_each = local.bucket_map

  statement {
    sid       = "DenyHttpRequests"
    effect    = "Deny"
    actions   = ["s3:*"]
    resources = ["arn:aws:s3:::${each.key}/*"]

    condition {
      test     = "Bool"
      variable = "aws:SecureTransport"
      values   = ["false"]
    }

    principals {
      type        = "AWS"
      identifiers = ["*"]
    }
  }

  dynamic "statement" {
    for_each = var.additional_statements

    content {
      sid    = statement.value.sid
      effect = statement.value.effect
      principals {
        type        = statement.value.type
        identifiers = statement.value.identifiers
      }
      actions   = statement.value.actions
      resources = statement.value.resources
    }
  }
}

resource "aws_s3_bucket_policy" "s3_policy" {
  for_each   = local.bucket_map
  bucket     = each.key
  policy     = data.aws_iam_policy_document.s3_policy[each.key].json
  depends_on = [aws_s3_bucket.buckets]
}
