# Deployment Guide

This guide provides step-by-step instructions for deploying the OCR + LLM Document Processing Pipeline.

---

## Table of Contents

- [Local Deployment](#local-deployment)
- [Production Deployment](#production-deployment)
- [Troubleshooting](#troubleshooting)

---

## Local Deployment

Deploy the entire pipeline locally using LocalStack for development and testing.

### Prerequisites

- Docker and Docker Compose installed
- AWS CLI installed and configured
- Python 3.13+ (for local development)
- Valid Gemini API key (for LLM processing)

### Step 1: Setup Environment Variables

1. Copy the example environment file:
   ```bash
   cp .env.example .env
   ```

2. Edit `.env` file with your configuration:
   ```bash
   # LocalStack Configuration (default values work for local dev)
   AWS_ENDPOINT_URL=http://localhost:4566
   AWS_REGION=us-east-1
   AWS_ACCESS_KEY_ID=test
   AWS_SECRET_ACCESS_KEY=test

   # Required: Add your Gemini API key
   GEMINI_API_KEY=your-gemini-api-key-here

   # DynamoDB and S3 Configuration
   JOBS_TABLE_NAME=JobsTable
   BUCKET_NAME=doc-pipe-poc-bucket

   # OCR Configuration
   # Set to 'true' to use real AWS Textract (requires AWS credentials)
   USE_REAL_TEXTRACT=false
   # AWS S3 bridge bucket for real Textract (only needed if USE_REAL_TEXTRACT=true)
   AWS_BRIDGE_BUCKET=doc-pipe-poc-bridge
   ```

3. **Important:** Replace `your-gemini-api-key-here` with your actual Gemini API key

### Step 2: Start LocalStack

Start LocalStack using Docker Compose:

```bash
docker-compose up -d localstack
```

Verify LocalStack is running:
```bash
docker ps | grep localstack
```

You should see the LocalStack container running on port 4566.

### Step 3: Setup LocalStack Resources

Create the required S3 bucket and DynamoDB table:

```bash
./scripts/setup_localstack.sh
```

This script is idempotent - it safely checks if resources exist before creating them.

**Expected output:**
```
==========================================
Setting up LocalStack resources
==========================================
Checking S3 bucket: doc-pipe-poc-bucket...
✓ S3 bucket created: doc-pipe-poc-bucket
Checking DynamoDB table: JobsTable...
✓ DynamoDB table created: JobsTable

==========================================
LocalStack resources initialized successfully
==========================================
```

### Step 4: Deploy All Components

Deploy the entire pipeline with a single command:

```bash
./scripts/deploy_all.sh
```

This script is fully idempotent and will:
1. ✓ Verify LocalStack is running
2. ✓ Setup S3 bucket and DynamoDB table (if needed)
3. ✓ Deploy IAM roles
4. ✓ Deploy Step Functions state machine
5. ✓ Package and deploy all Lambda functions
6. ✓ Deploy API Gateway

**Expected output:**
```
================================
OCR + LLM Pipeline Deployment
================================

[1/6] Checking LocalStack...
✓ LocalStack is running

[2/6] Setting up LocalStack resources...
✓ S3 bucket already exists: doc-pipe-poc-bucket
✓ DynamoDB table already exists: JobsTable

[3/6] Deploying IAM roles...
...

[6/6] Deploying API Gateway...
✓ API Gateway deployed

================================
Deployment Complete!
================================

State Machine ARN:
  arn:aws:states:us-east-1:000000000000:stateMachine:ocr-llm-pipeline
```

### Step 5: Test the Pipeline

Run the end-to-end pipeline test:

```bash
./scripts/test_pipeline.sh
```

This will:
- Upload a test document to S3
- Submit a job via API Gateway
- Poll job status until completion
- Validate results in DynamoDB

**Expected output:**
```
================================
Testing OCR + LLM Pipeline
================================

[1/5] Getting API Gateway ID...
✓ API ID: abc123xyz

[2/5] Uploading test document...
✓ Document uploaded: s3://doc-pipe-poc-bucket/test/sample_invoice.pdf

[3/5] Submitting job...
✓ Job created: job-123-abc

[4/5] Polling job status...
  Attempt 1/30: Status = PENDING
  Attempt 2/30: Status = RUNNING
  ...
  Attempt 8/30: Status = COMPLETED
✓ Job completed successfully

[5/5] Validating results...
✓ Job found in DynamoDB

================================
Pipeline Test Complete!
================================
```

### Step 6: Test Webhook Delivery (Optional)

Test webhook notifications using webhook.site:

1. Get a test webhook URL:
   ```bash
   # Visit https://webhook.site and copy your unique URL
   WEBHOOK_URL="https://webhook.site/your-unique-id"
   ```

2. Create a job with webhook:
   ```bash
   curl -X POST "http://localhost:4566/restapis/${API_ID}/dev/_user_request_/jobs" \
     -H "Content-Type: application/json" \
     -d "{
       \"fileUrl\": \"s3://doc-pipe-poc-bucket/test/sample.pdf\",
       \"callbackUrl\": \"${WEBHOOK_URL}\",
       \"schema\": {\"type\": \"object\", \"properties\": {\"name\": {\"type\": \"string\"}}}
     }"
   ```

3. Monitor webhook.site dashboard - you'll see the POST request when job completes

**Webhook Delivery:**
- Sent when job status reaches COMPLETED or FAILED
- Includes full job results and metadata
- Retries up to 3 times on failure (5s intervals)
- Webhook delivery failures don't fail the job

### Step 7: Validate Deployment (Optional)

Run comprehensive validation checks:

```bash
./scripts/validate_poc.sh
```

This validates:
- Infrastructure (LocalStack, S3, DynamoDB)
- Lambda functions deployed
- Step Functions state machine
- API Gateway configuration
- Environment variables
- End-to-end API functionality

**Expected output:**
```
==========================================
📊 Validation Summary
==========================================
Total Tests: 16
Passed: 14+
Failed: 0-2 (test fixtures are optional)

✅ All critical validations passed!
```

### Accessing the API

Once deployed, the API is available at:

**Base URL:**
```
http://localhost:4566/restapis/{API_ID}/dev/_user_request_
```

Get your API ID:
```bash
aws --endpoint-url=http://localhost:4566 apigateway get-rest-apis \
  --query 'items[0].id' --output text
```

**Endpoints:**

- **POST /jobs** - Submit a new document processing job
  ```bash
  curl -X POST "http://localhost:4566/restapis/{API_ID}/dev/_user_request_/jobs" \
    -H "Content-Type: application/json" \
    -d '{
      "fileUrl": "s3://doc-pipe-poc-bucket/test/sample.pdf",
      "callbackUrl": "https://webhook.site/your-unique-id",
      "schema": {"type": "object", "properties": {"name": {"type": "string"}}}
    }'
  ```

- **GET /jobs/{jobId}** - Get job status and results
  ```bash
  curl "http://localhost:4566/restapis/{API_ID}/dev/_user_request_/jobs/{jobId}"
  ```

### Cleanup

To clean up all resources:

1. Delete Lambda functions:
   ```bash
   ./scripts/delete_lambdas.sh
   ```

2. Stop LocalStack:
   ```bash
   docker-compose down
   ```

---

## Production Deployment

> **Coming Soon**: Production deployment instructions for AWS will be added here.

---

## Troubleshooting

### LocalStack Not Running

**Issue:** `Warning: LocalStack may not be running`

**Solution:**
```bash
# Start LocalStack
docker-compose up -d localstack

# Check status
docker ps | grep localstack

# Check logs
docker logs ai-processors-localstack-1
```

### Lambda Deployment Fails

**Issue:** Lambda deployment errors

**Solution:**
```bash
# Delete existing lambdas
./scripts/delete_lambdas.sh

# Redeploy
./scripts/deploy_all.sh
```

### Job Status Stuck at PENDING

**Issue:** Jobs remain in PENDING status

**Solution:**
```bash
# Check Lambda logs
docker logs -f ai-processors-localstack-1 | grep -i error

# Verify environment variables are loaded
grep GEMINI_API_KEY .env

# Redeploy lambdas with updated config
./scripts/deploy_all.sh
```

### GEMINI_API_KEY Not Found

**Issue:** `GEMINI_API_KEY not set` warning

**Solution:**
1. Verify `.env` file exists and contains the key:
   ```bash
   cat .env | grep GEMINI_API_KEY
   ```

2. Make sure the key is valid (get one from https://makersuite.google.com/app/apikey)

3. Redeploy:
   ```bash
   ./scripts/deploy_all.sh
   ```

### Endpoint Connection Error

**Issue:** `Could not connect to the endpoint URL: "http://localhost:4566/"`

**Solution:**
This usually means AWS_ENDPOINT_URL is incorrectly set in Lambda environment. This should be automatically handled by LocalStack.

```bash
# Verify Lambda doesn't have AWS_ENDPOINT_URL set
aws --endpoint-url=http://localhost:4566 lambda get-function-configuration \
  --function-name ocr-task \
  --query 'Environment.Variables'

# If AWS_ENDPOINT_URL is present, redeploy
./scripts/deploy_all.sh
```

### Webhook Not Received

**Issue:** Job completes but webhook not delivered

**Solution:**
```bash
# Check webhook delivery status in DynamoDB
aws --endpoint-url=http://localhost:4566 dynamodb get-item \
  --table-name JobsTable \
  --key '{"jobId": {"S": "your-job-id"}}' \
  --query 'Item.{url:callbackUrl.S,delivered:webhookDelivered.BOOL,at:webhookDeliveredAt.S}'

# Check webhook-task Lambda logs
docker logs -f ai-processors-localstack-1 | grep webhook-task

# Verify webhook URL is accessible
curl -X POST "https://your-webhook-url" \
  -H "Content-Type: application/json" \
  -d '{"test": "payload"}'
```

**Common causes:**
- Webhook URL not accessible (firewall, wrong URL)
- Webhook endpoint timeout (>30s)
- Webhook endpoint returning non-2xx status

### Full Reset

If all else fails, perform a full reset:

```bash
# 1. Stop everything
docker-compose down

# 2. Remove LocalStack volume (WARNING: deletes all data)
docker volume rm ai-processors_localstack-volume || true

# 3. Restart LocalStack
docker-compose up -d localstack

# 4. Redeploy everything
./scripts/deploy_all.sh

# 5. Test
./scripts/test_pipeline.sh
```

### Getting Help

- Check script outputs for detailed error messages
- Review LocalStack logs: `docker logs ai-processors-localstack-1`
- See individual script documentation in `scripts/README`
- Open an issue on GitHub with error details

---

## Maintenance Scripts

| Script | Description | Idempotent |
|--------|-------------|-----------|
| `setup_localstack.sh` | Create S3 bucket and DynamoDB table | ✅ Yes |
| `deploy_all.sh` | Deploy entire pipeline | ✅ Yes |
| `deploy_lambdas.sh` | Deploy Lambda functions only | ✅ Yes |
| `deploy_state_machine.sh` | Deploy Step Functions | ✅ Yes |
| `deploy_api_gateway.sh` | Deploy API Gateway | ✅ Yes |
| `delete_lambdas.sh` | Delete all Lambda functions | ✅ Yes |
| `test_pipeline.sh` | Run E2E pipeline test | ✅ Yes |
| `validate_poc.sh` | Comprehensive validation | ✅ Yes |

All scripts are designed to be idempotent and can be safely run multiple times.
