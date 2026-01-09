# Synthetic Monitoring - E2E Tests

Uses End-to-end testing suite to monitor the document processing pipeline. Validates the complete job lifecycle from creation through webhook delivery and notifies if something goes wrong.

## Overview

This suite is scheduled to run on regular basis and performs black-box HTTP testing against the deployed API, verifying:

- Job creation and status transitions
- Document processing (PDF, XLS, XLSX, JPEG)
- Multi-document consolidation
- Webhook delivery
- Schema validation
- Error handling scenarios

## Requirements

- Docker and Docker Compose
- AWS credentials configured (SSO or access keys)
- ngrok account (free tier works) for webhook tunneling

## Configuration

Create a `.env` file or set environment variables:

### Required

| Variable | Description |
|----------|-------------|
| `AWS_PROFILE` | AWS profile name for credentials |
| `NGROK_AUTHTOKEN` | Your ngrok authentication token |

### Optional

| Variable | Default | Description |
|----------|---------|-------------|
| `USE_NGROK` | `true` | Set to `false` to use custom webhook URL |
| `WEBHOOK_PUBLIC_URL` | - | Required when `USE_NGROK=false` |
| `AWS_REGION` | `eu-central-1` | AWS region |
| `BUCKET_NAME` | `dev-qc-pdf-parser` | S3 bucket for test files |
| `JOBS_TABLE_NAME` | `dev-qc-jobs-table` | DynamoDB table name |
| `API_BASE_URL` | Lambda URL | API endpoint to test against |
| `SNS_TOPIC_ARN` | - | SNS topic for failure notifications |

## Running Tests

### With Docker Compose

```bash
# Build and run
docker compose up --build

# Run with custom env file, i.e. .env.dev
docker compose --env-file .env.dev up --build
```

### Local Development

```bash
# Install dependencies
pip install -r requirements.txt

# Set environment variables
export AWS_PROFILE=your-profile
export USE_NGROK=false
export WEBHOOK_PUBLIC_URL=https://your-webhook-url.com
export API_BASE_URL=https://your-api-url.com

# Run tests
pytest ai-processors/tests/e2e -v
```

## Project Structure

```
syn-monitoring/
├── Dockerfile
├── docker-compose.yml
├── entrypoint.sh
├── requirements.txt
└── ai-processors/tests/
    ├── e2e/              # Test files
    │   ├── conftest.py   # pytest fixtures
    │   ├── helpers.py    # Shared utilities
    │   └── test_*.py     # Test modules
    └── fixtures/
        ├── schemas/      # JSON schemas
        └── pdfs/         # Test documents
```

## How It Works

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                            RECURRENT EXECUTION                              │
└─────────────────────────────────────────────────────────────────────────────┘

Daily 08:00 UTC (for example)
        │
        ▼
┌───────────────┐
│  EventBridge  │ ──── Triggers ECS RunTask
└───────┬───────┘
        │
        ▼
┌───────────────┐
│ Fargate Task  │ ──── Pulls image from ECR
│    Starts     │
└───────┬───────┘
        │
        │
        ▼
┌───────────────┐
│ pytest runs   │ ──── Executes tests/e2e/*
│ e2e tests     │      Uses ngrok URL as WEBHOOK_PUBLIC_URL
└───────┬───────┘
        │
        ├──────────────────────────────────────┐
        │                                      │
        ▼                                      ▼
┌───────────────┐                      ┌───────────────┐
│    SUCCESS    │                      │    FAILURE    │
│  exit code 0  │                      │  exit code 1  │
└───────┬───────┘                      └───────┬───────┘
        │                                      │
        ▼                                      ▼
┌───────────────┐                      ┌───────────────┐
│  Log only     │                      │  SNS Publish  │ ──── Email notification
│ (CloudWatch)  │                      │  + Log        │      with test output
└───────────────┘                      └───────────────┘
```

1. **Webhook Setup**: ngrok creates a public tunnel to receive webhook callbacks
2. **Fixtures Upload**: Test schemas and documents are uploaded to S3
3. **Test Execution**: pytest runs E2E tests against the API
4. **Job Lifecycle**: Tests create jobs, poll for completion, and verify webhooks
5. **Validation**: Asserts on API responses, DynamoDB records, S3 results, and webhook payloads

## Updating Tests

To sync tests from the main `ai-processors` repository:

```bash
./update_tests.sh
```
