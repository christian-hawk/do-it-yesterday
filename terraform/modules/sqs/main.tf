data "aws_caller_identity" "current" {}

# Normalize queue config and compute DLQ names (preserves FIFO)
locals {
  queues = {
    for k, v in var.queues :
    k => {
      name       = k
      config     = v
      is_fifo    = endswith(k, ".fifo") || lookup(v, "fifo", false)
      dlq_suffix = lookup(v, "dlq_suffix", "-dlq")
      dlq_name   = (
        (endswith(k, ".fifo") || lookup(v, "fifo", false))
        ? "${trimsuffix(k, ".fifo")}${lookup(v, "dlq_suffix", "-dlq")}.fifo"
        : "${k}${lookup(v, "dlq_suffix", "-dlq")}"
      )
    }
  }
}

# ---------- Dead Letter Queues ----------
resource "aws_sqs_queue" "dlqs" {
  for_each = local.queues

  name = each.value.dlq_name

  # Match FIFO characteristics if needed
  fifo_queue                     = each.value.is_fifo
  content_based_deduplication    = lookup(each.value.config, "content_based_deduplication", false) && each.value.is_fifo

  # Simple owner policy for DLQ
  policy = data.aws_iam_policy_document.sqs_policy_document_dlq[each.key].json

  tags = merge({
    "Name" = "${each.value.dlq_name}-sqs"
    "Type" = "dlq"
  }, lookup(each.value.config, "tags", {}))
}

data "aws_iam_policy_document" "sqs_policy_document_dlq" {
  for_each = local.queues

  statement {
    sid     = "__owner_statement"
    effect  = "Allow"

    principals {
      type        = "AWS"
      identifiers = ["arn:aws:iam::${data.aws_caller_identity.current.account_id}:root"]
    }

    actions   = ["sqs:*"]
    resources = ["arn:aws:sqs:${var.region}:${data.aws_caller_identity.current.account_id}:${each.value.dlq_name}"]
  }
}

# ---------- Primary Queues ----------
resource "aws_sqs_queue" "queues" {
  for_each = local.queues

  name = each.value.name

  visibility_timeout_seconds = lookup(each.value.config, "visibility_timeout_seconds", 600)

  # FIFO toggles (only valid if FIFO)
  fifo_queue                  = each.value.is_fifo
  content_based_deduplication = lookup(each.value.config, "content_based_deduplication", false) && each.value.is_fifo

  # Wire up redrive to the DLQ
  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.dlqs[each.key].arn
    maxReceiveCount     = lookup(each.value.config, "max_receive_count", 5)
  })

  policy = data.aws_iam_policy_document.sqs_policy_document[each.key].json

  tags = merge({
    "Name" = "${each.value.name}-sqs"
    "Type" = "primary"
  }, lookup(each.value.config, "tags", {}))
}

data "aws_iam_policy_document" "sqs_policy_document" {
  for_each = local.queues

  statement {
    sid     = "__owner_statement"
    effect  = "Allow"

    principals {
      type        = "AWS"
      identifiers = ["arn:aws:iam::${data.aws_caller_identity.current.account_id}:root"]
    }

    actions   = ["sqs:*"]
    resources = ["arn:aws:sqs:${var.region}:${data.aws_caller_identity.current.account_id}:${each.value.name}"]
  }
}

