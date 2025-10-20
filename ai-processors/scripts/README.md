# Scripts Directory

## Purpose

Automation scripts for deployment, testing, and infrastructure management.

## Scripts Overview

### Deployment Scripts

**setup_localstack.sh**
- Creates S3 bucket and DynamoDB table in LocalStack
- Idempotent (safe to run multiple times)
- Run first before deploying infrastructure

**package_lambda.sh <lambda_name>**
- Packages a single Lambda function with dependencies
- Uses Docker (SAM build image) to compile C extensions
- Output: dist/<lambda_name>.zip
- Usage: ./scripts/package_lambda.sh ocr_task

**deploy_iam_roles.sh**
- Creates IAM roles for Lambda and Step Functions
- Grants necessary permissions (S3, DynamoDB, Textract, etc.)

**deploy_lambdas.sh**
- Deploys all 4 Lambda functions to LocalStack
- Sets environment variables (GEMINI_API_KEY, etc.)
- Configures timeouts and memory limits

**deploy_state_machine.sh**
- Deploys Step Functions state machine
- Updates ARNs in state machine definition
- Creates ocr-llm-pipeline

**deploy_api_gateway.sh**
- Creates REST API with POST /jobs and GET /jobs/{jobId}
- Integrates with api-handler Lambda
- Deploys to 'dev' stage

**deploy_all.sh**
- Master deployment script
- Runs all deployment scripts in correct order
- Use this for full infrastructure deployment

### Testing Scripts

**test_pipeline.sh**
- End-to-end pipeline test via API Gateway
- Uploads sample invoice, creates job, polls status
- Validates results in DynamoDB

**validate_poc.sh**
- Comprehensive validation of entire POC
- Checks: LocalStack, Lambdas, Step Functions, API Gateway, fixtures
- Runs E2E API test
- Returns pass/fail summary

## Usage

### Initial Deployment
```bash
# Start LocalStack first
docker-compose up -d

# Deploy everything
./scripts/deploy_all.sh

# Upload test fixtures
./tests/fixtures/upload_fixtures.sh

# Validate deployment
./scripts/validate_poc.sh
```

### Update Single Lambda
```bash
./scripts/package_lambda.sh llm_task
aws --endpoint-url=http://localhost:4566 lambda update-function-code \
  --function-name llm-task \
  --zip-file fileb://dist/llm_task.zip
```

### Re-deploy After Changes
```bash
./scripts/deploy_all.sh  # Redeploys everything
```

## Developer Notes

- All scripts assume LocalStack running on localhost:4566
- Set AWS_ENDPOINT_URL=http://localhost:4566 for LocalStack
- For production AWS: remove --endpoint-url flags and set AWS credentials
- Scripts are idempotent (safe to run multiple times)
- Check script exit codes: 0 = success, non-zero = failure
