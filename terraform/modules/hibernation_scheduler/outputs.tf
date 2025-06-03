output "lambda_function_name" {
  value = aws_lambda_function.this.function_name
}

output "api_url" {
  value = aws_apigatewayv2_api.api.api_endpoint
}
