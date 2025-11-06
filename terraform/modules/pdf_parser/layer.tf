resource "null_resource" "package_layer" {
  triggers = {
    always_run = timestamp()
  }
  provisioner "local-exec" {
    working_dir = "${path.module}/../../../ai-processors"
    command = <<EOF
      chmod +x scripts/build_textractor_layer.sh
      ./scripts/build_textractor_layer.sh
      unzip -o dist/layers/textractor-pandas-layer.zip -d dist/layers/textractor_layer
    EOF
    environment = {
      ENVIRONMENT = var.environment
    }
  }
}

data "archive_file" "textractor_layer_zip" {
  type        = "zip"
  source_dir  = "${path.module}/../../../ai-processors/dist/layers/textractor_layer"
  output_path = "${path.module}/../../../ai-processors/dist/layers/textractor_layer.zip"
  depends_on  = [null_resource.package_layer]
}

resource "aws_lambda_layer_version" "textractor_layer" {
  filename          = data.archive_file.textractor_layer_zip.output_path
  layer_name        = "${var.environment}-${var.name}-textractor-layer"
  compatible_runtimes = ["python3.8", "python3.9", "python3.10", "python3.11"]
  source_code_hash = data.archive_file.textractor_layer_zip.output_base64sha256
}