# Output ARNs of the created buckets as a list of strings
output "bucket_arns" {
  value = [for bucket in aws_s3_bucket.buckets : bucket.arn]
}

# Output IDs of the created buckets as a list of strings
output "bucket_ids" {
  value = [for bucket in aws_s3_bucket.buckets : bucket.id]
}
