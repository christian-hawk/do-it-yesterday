# AI Processors LocalStack Deployment Guide

This guide explains how to deploy the AI Processors pipeline to LocalStack for local development.

## Quick Start

### First Time Setup
```bash
# Make sure LocalStack is running
docker-compose up -d localstack

# Deploy everything
make deploy
```

### After LocalStack Restart (Nuclear Option)
```bash
# Stop LocalStack, restart it, and redeploy everything
make full-reset
```

## Common Issues and Solutions

### Problem: "Runtime.ImportModuleError: No module named 'textractor'"

**Cause**: The textractor layer zip file is missing or LocalStack is using a stale layer version.

**Solution**:
```bash
make full-reset
```

This will:
1. Stop and remove LocalStack containers
2. Start LocalStack fresh
3. Build the textractor layer
4. Deploy everything in the correct order

### Problem: Backend getting 403 errors from Lambda Function URL

**Cause**: The Lambda function URL changed after LocalStack restart, but the backend .env still has the old URL.

**Solution**:
```bash
make update-backend-env
```

Then restart your backend server:
```bash
cd ../backend
npm run start:dev
```

### Problem: NoSuchBucket errors after LocalStack restart

**Cause**: LocalStack with `PERSISTENCE=0` doesn't persist S3 buckets across restarts.

**Solution**:
```bash
make setup-buckets
```

Or just run the full deployment:
```bash
make deploy
```

## Makefile Targets

### 🚀 Common Deployment Targets

#### `make deploy`
Deploys everything assuming LocalStack is already running. This is the main deployment command.

Steps:
1. Waits for LocalStack to be ready
2. Creates S3 buckets (doc-pipe-poc-bucket, master-product-database, dev-qc-exports)
3. Creates DynamoDB table (JobsTable)
4. Creates IAM roles
5. Builds textractor Lambda layer
6. Deploys textractor Lambda layer
7. Deploys Step Functions state machines
8. Deploys all Lambda functions
9. Updates backend .env with new Lambda function URL

#### `make full-reset`
The nuclear option. Stops LocalStack, restarts it, and redeploys everything from scratch.

Use this when:
- Lambda layer issues persist
- You want a clean slate
- LocalStack is misbehaving

#### `make update-backend-env`
Updates the backend .env file with the current Lambda function URL.

Use this when:
- LocalStack restarted and the Lambda function URL changed
- You manually redeployed the api-handler Lambda

### 🔧 Individual Deployment Steps

#### `make clean`
Stops and removes LocalStack containers (including volumes).

**Warning**: This deletes all LocalStack data.

#### `make restart-localstack`
Restarts LocalStack container without losing volumes (if persistence is enabled).

#### `make setup`
Sets up AWS resources:
- Creates S3 buckets
- Creates DynamoDB table
- Creates IAM roles

#### `make build-layer`
Builds the textractor Lambda layer using Docker.

This creates `dist/layers/textractor-pandas-layer.zip` containing:
- textractor library
- pandas library
- All dependencies

**Note**: This can take 5-10 minutes on first build.

#### `make deploy-layer`
Deploys the textractor Lambda layer to LocalStack.

If the layer zip doesn't exist, it will build it first.

Saves the layer ARN to `.layer-arn` file for use by subsequent targets.

#### `make deploy-state-machines`
Deploys Step Functions state machines:
- `ocr-llm-pipeline` (Extraction pipeline)
- `consolidation-pipeline` (Consolidation pipeline)

Saves ARNs to `.extraction-state-machine-arn` and `.consolidation-state-machine-arn` files.

#### `make deploy-lambdas`
Deploys all 9 Lambda functions:
1. `api-handler` - Entry point for document processing
2. `file-type-detection-task` - Detects PDF/XLS/XLSX files
3. `xls-to-markdown-task` - Converts XLS/XLSX to markdown
4. `doc-type-validation-task` - Validates document title
5. `ocr-task` - Performs OCR using AWS Textract
6. `llm-task` - Extracts data using Gemini LLM
7. `llm-validation-task` - Validates extraction results
8. `persistence-task` - Saves results to DynamoDB
9. `webhook-task` - Delivers callback to backend

**Requirements**:
- Layer ARN must be available (run `make deploy-layer` first)
- State machine ARNs must be available (run `make deploy-state-machines` first)

### 🧪 Testing Targets

#### `make test-unit-all`
Runs unit tests.

#### `make test-integration-all`
Runs integration tests (deploys fixtures first).

#### `make test-e2e-all`
Runs end-to-end tests.

**Requirements**:
- LocalStack must be deployed
- Valid Gemini API key in .env
- `IS_LOCAL_DEV=true` in .env

## Architecture

### S3 Buckets

| Bucket | Purpose | Created By |
|--------|---------|------------|
| `doc-pipe-poc-bucket` | AI processors working storage | `make setup-buckets` |
| `master-product-database` | Backend document uploads | `make setup-buckets` |
| `dev-qc-exports` | Backend CSV exports | `make setup-buckets` |

### DynamoDB Tables

| Table | Purpose | Schema |
|-------|---------|--------|
| `JobsTable` | ML pipeline job tracking | `jobId` (String, HASH) |

### Lambda Layers

| Layer | Purpose | Size | Build Time |
|-------|---------|------|------------|
| `textractor-pandas-layer` | OCR support (textractor + pandas) | ~32MB | 5-10 min |

### State Machines

| State Machine | Purpose | ARN |
|---------------|---------|-----|
| `ocr-llm-pipeline` | Document extraction pipeline | Saved in `.extraction-state-machine-arn` |
| `consolidation-pipeline` | Document consolidation pipeline | Saved in `.consolidation-state-machine-arn` |

## Deployment Order

The Makefile ensures the correct deployment order:

```
1. setup
   ├── wait-for-localstack
   ├── setup-buckets
   ├── setup-dynamodb
   └── setup-iam

2. build-layer
   └── (builds textractor layer)

3. deploy-layer
   └── (saves ARN to .layer-arn)

4. deploy-state-machines
   └── (saves ARNs to .extraction-state-machine-arn and .consolidation-state-machine-arn)

5. deploy-lambdas
   ├── (reads .layer-arn)
   ├── (reads .extraction-state-machine-arn)
   └── (reads .consolidation-state-machine-arn)

6. update-backend-env
   └── (updates ../backend/.env with new Lambda function URL)
```

## Environment Variables

### Required Environment Variables (in `.env`)

```bash
# AWS Configuration
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=test
AWS_SECRET_ACCESS_KEY=test
AWS_ENDPOINT_URL=http://localhost:4566

# Gemini API
GEMINI_API_KEY=your-api-key-here

# OCR Configuration
IS_LOCAL_DEV=true
AWS_BRIDGE_BUCKET=doc-pipe-poc-bridge

# DynamoDB
JOBS_TABLE_NAME=JobsTable

# S3
BUCKET_NAME=doc-pipe-poc-bucket
```

### Backend Environment Variables (in `../backend/.env`)

```bash
# ML Pipeline
ML_PIPELINE_ENDPOINT=http://[lambda-url].lambda-url.us-east-1.localhost.localstack.cloud:4566/jobs

# AWS Configuration
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=test
AWS_SECRET_ACCESS_KEY=test
AWS_ENDPOINT_URL=http://localhost:4566
AWS_S3_DOCUMENTS_BUCKET=master-product-database
AWS_S3_EXPORTS_BUCKET=dev-qc-exports
```

## Troubleshooting

### Check LocalStack Health
```bash
curl http://localhost:4566/_localstack/health
```

### Check S3 Buckets
```bash
aws --endpoint-url=http://localhost:4566 s3 ls
```

### Check DynamoDB Tables
```bash
aws --endpoint-url=http://localhost:4566 dynamodb list-tables
```

### Check Lambda Functions
```bash
aws --endpoint-url=http://localhost:4566 lambda list-functions
```

### Check Lambda Function URL
```bash
aws --endpoint-url=http://localhost:4566 lambda get-function-url-config \
  --function-name api-handler --query 'FunctionUrl' --output text
```

### Check Lambda Layer
```bash
aws --endpoint-url=http://localhost:4566 lambda list-layer-versions \
  --layer-name textractor-pandas-layer
```

### Check State Machines
```bash
aws --endpoint-url=http://localhost:4566 stepfunctions list-state-machines
```

### View Lambda Logs
```bash
# Stream logs from LocalStack container
docker logs -f ai-processors-localstack-1 | grep lambda
```

## Tips

### Speed Up Deployments

If you're making changes to Lambda code only:
```bash
# Just redeploy Lambdas (skip layer rebuild)
make deploy-lambdas update-backend-env
```

### Clean Up Old Layers

LocalStack accumulates layer versions. To clean up:
```bash
# List all layer versions
aws --endpoint-url=http://localhost:4566 lambda list-layer-versions \
  --layer-name textractor-pandas-layer

# Delete old versions (LocalStack doesn't enforce version limits)
aws --endpoint-url=http://localhost:4566 lambda delete-layer-version \
  --layer-name textractor-pandas-layer --version-number 1
```

### Test Without Backend Integration

You can test the ML pipeline directly:
```bash
cd tests/e2e
pytest test_ocr_llm_pipeline.py -v
```

## Known Issues

### Issue: Lambda containers persist across restarts

**Symptom**: Even after redeploying Lambda functions, they still import old layer versions.

**Cause**: LocalStack caches Lambda containers.

**Solution**: Use `make full-reset` to stop and restart LocalStack completely.

### Issue: Layer file not found errors

**Symptom**: Lambda import fails with "No module named 'textractor'" even though layer is attached.

**Cause**: The layer zip file (`dist/layers/textractor-pandas-layer.zip`) doesn't exist or is corrupted.

**Solution**:
```bash
# Force rebuild the layer
rm -rf dist/layers
make build-layer deploy-layer
```

### Issue: Backend can't connect to ML pipeline

**Symptom**: Backend logs show 403 or connection refused errors.

**Cause**: Lambda function URL changed after LocalStack restart.

**Solution**:
```bash
make update-backend-env
# Then restart backend server
```

## Development Workflow

### Making Changes to Lambda Code

```bash
# 1. Make your changes to Lambda code
vim src/lambdas/llm_task/handler.py

# 2. Redeploy just the Lambdas
make deploy-lambdas

# 3. Test your changes
cd tests/e2e
pytest test_ocr_llm_pipeline.py -v
```

### Making Changes to Layer Dependencies

```bash
# 1. Update requirements in build script
vim scripts/build_textractor_layer.sh

# 2. Rebuild and redeploy layer
rm -rf dist/layers
make build-layer deploy-layer

# 3. Redeploy Lambdas to pick up new layer
make deploy-lambdas
```

### Making Changes to State Machine Definition

```bash
# 1. Update state machine definition
vim src/step_functions/definitions/ocr_llm_pipeline.asl.json

# 2. Redeploy state machines
make deploy-state-machines

# 3. Redeploy Lambdas to pick up new ARNs
make deploy-lambdas
```

## Production Deployment

This Makefile is designed for **local development only** using LocalStack.

For production deployment to real AWS:
1. Use the original `deploy_all.sh` script
2. Set appropriate AWS credentials
3. Update S3 bucket names to production values
4. Remove `ENDPOINT_URL` from configuration
5. Use proper IAM roles instead of LocalStack's dummy roles

## Support

If you encounter issues not covered in this guide:

1. Check LocalStack logs: `docker logs ai-processors-localstack-1`
2. Try `make full-reset` as a last resort
3. Check `.layer-arn` and `.extraction-state-machine-arn` files exist
4. Verify all environment variables are set correctly
5. Ensure Docker has sufficient resources (4GB+ RAM recommended)
