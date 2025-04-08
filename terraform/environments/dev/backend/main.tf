resource "random_id" "suffix" {
  byte_length = 4
}

module "aws_backend" {
  source = "cloudposse/tfstate-backend/aws"

  name = "qc-tf-state-${var.environment}-${var.region}-${random_id.suffix.hex}"

  terraform_backend_config_file_path = ".."
  terraform_backend_config_file_name = "backend.tf"
  force_destroy                      = false
}
