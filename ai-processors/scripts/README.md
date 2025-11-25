# Scripts Directory

## Purpose

Automation scripts for deployment, testing, and infrastructure management.

## Scripts Overview

### Deployment Scripts

**setup_localstack.sh [env_file]**
- Creates S3 bucket and DynamoDB table in LocalStack
- Idempotent (safe to run multiple times)
- Run first before deploying infrastructure
- Optional: specify .env file to load (default: .env)

**package_lambda.sh <lambda_name>**
- Packages a single Lambda function with dependencies
- Uses Docker (SAM build image) to compile C extensions
- Output: dist/<lambda_name>.zip
- Usage: ./scripts/package_lambda.sh ocr_task

**deploy_iam_roles.sh**
- Creates IAM roles for Lambda and Step Functions
- Grants necessary permissions (S3, DynamoDB, Textract, etc.)

**deploy_lambdas.sh [env_file]**
- Deploys all 4 Lambda functions to LocalStack
- Sets environment variables (GEMINI_API_KEY, etc.)
- Configures timeouts and memory limits
- Optional: specify .env file to load (default: .env)

**deploy_state_machine.sh [env_file]**
- Deploys Step Functions state machine
- Updates ARNs in state machine definition
- Creates ocr-llm-pipeline
- Optional: specify .env file to load (default: .env)

**deploy_api_gateway.sh**
- Creates REST API with POST /jobs and GET /jobs/{jobId}
- Integrates with api-handler Lambda
- Deploys to 'dev' stage

**deploy_all.sh [env_file]**
- Master deployment script
- Runs all deployment scripts in correct order
- Use this for full infrastructure deployment
- Optional: specify .env file to load (default: .env)
- The specified env_file is passed to all sub-scripts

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

# Deploy everything (uses .env by default)
./scripts/deploy_all.sh

# Or deploy with a specific .env file
./scripts/deploy_all.sh .env.integration.test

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
./scripts/deploy_all.sh  # Redeploys everything (uses .env)
./scripts/deploy_all.sh .env.integration.test  # Use specific env file
```

### Environment Files
All deployment scripts accept an optional `.env` file parameter:
- **Default**: Uses `.env` if no parameter is provided
- **Integration tests**: Use `.env.integration.test` for test environments
- **Example**: `./scripts/deploy_all.sh .env.integration.test`

Scripts that support the `[env_file]` parameter:
- `setup_localstack.sh`
- `deploy_lambdas.sh`
- `deploy_state_machine.sh`
- `deploy_textractor_layer.sh`
- `build_textractor_layer.sh`
- `deploy_all.sh` (passes the parameter to all sub-scripts)

## Developer Notes

- All scripts assume LocalStack running on localhost:4566
- Set AWS_ENDPOINT_URL=http://localhost:4566 for LocalStack
- For production AWS: remove --endpoint-url flags and set AWS credentials
- Scripts are idempotent (safe to run multiple times)
- Check script exit codes: 0 = success, non-zero = failure
