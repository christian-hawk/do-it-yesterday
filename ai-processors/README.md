# OCR + LLM Document Processing Pipeline

An automated document processing pipeline that combines OCR (AWS Textract) and Excel parsing with LLM-based structured data extraction (Google Gemini 2.5 Pro).

## Overview

This system processes PDF, Excel, and JPEG documents through a serverless pipeline that:
1. **Detects file type** automatically (PDF, XLS, XLSX, JPEG) via extension and MIME validation
2. **Extracts text/data** using appropriate method:
   - **PDFs/JPEGs**: AWS Textract OCR (handles 73-page documents in ~90s)
   - **Excel files**: Pandas-based parsing with intelligent header detection and markdown conversion
3. Extracts structured data matching a user-provided JSON Schema using Google Gemini 2.5 Pro (~220s)
4. Stores results in S3 and provides status tracking via DynamoDB
5. Exposes a REST API for asynchronous job management

**Key Features:**
- ✅ Multi-format support: PDF, XLS, XLSX, JPEG with automatic file type detection
- ✅ Async processing with AWS Step Functions orchestration
- ✅ Modular architecture (swap OCR or LLM providers easily)
- ✅ JSON Schema-driven extraction
- ✅ Markdown extraction:
  - PDFs: Textractor Lambda Layer (preserves tables, headers, structure)
  - Excel: Intelligent header detection + pandas markdown conversion
- ✅ JSON Schema validation with automatic retry (up to 3 attempts)
- ✅ Feedback loop: validation errors enrich retry prompts for self-correction
- ✅ Conversation session tracking in S3 for debugging and analysis
- ✅ Real-time job status polling
- ✅ Webhook notifications for job completion/failure
- ✅ Comprehensive error handling and observability
- ✅ LocalStack support for local development
- ✅ **Document Consolidation**: Merge multiple OCR extractions into a single "Golden Record" with LLM-based conflict resolution

## Architecture

```
┌─────────────┐
│  API Client │
└──────┬──────┘
       │ POST /jobs {fileUrl, schema (Draft 7)}
       ▼
┌─────────────────┐       ┌──────────────┐
│  API Handler    │──────▶│  DynamoDB    │
│  Lambda         │       │  (JobsTable) │
└─────┬───────────┘       └──────────────┘
      │ Start execution
      ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│               Step Functions State Machine (with Feedback Loop)              │
│                                                                              │
│                       ┌──────────┐                                           │
│                       │File Type │                                           │
│                       │Detection │                                           │
│                       └──────────┘                                           │
│                      /     │      \                                          │
│           PDF ──────┘      │       └────── XLS/XLSX                          │
│            │             JPEG                 │                              │
│            ▼               │                  ▼                              │
│     ┌─────────┐            │           ┌────────────┐                        │
│     │Doc Type │            │           │  XLS to    │                        │
│     │Validate │            │           │  Markdown  │                        │
│     └────┬────┘            │           └─────┬──────┘                        │
│          └───────┬─────────┴─────────────────┘                               │
│                  ▼                                                           │
│               ┌─────┐                                                        │
│               │ OCR │                                                        │
│               │Task │                                                        │
│               └──┬──┘                                                        │
│                  │                                                           │
│                  │                                                           │
│                  ▼                                                           │
│              ┌─────┐  ┌────────┐  ┌────────┐  ┌────────┐                     │
│              │ LLM │─▶│  LLM   │─▶│Persist │─▶│Webhook │                     │
│              │Task │◀─│Validate│  │  Task  │  │  Task  │                     │
│              └─────┘  └────┬───┘  └────────┘  └────────┘                     │
│                 ▲          │                                                 │
│                 │          │ Invalid? Pass errors                            │
│                 └──────────┘ (Feedback Loop)                                 │
│                        Max 2 retries                                         │
│                                                                              │
└──────────────────────────────────────────────────────────────────────────────┘
     │            │           │               │
     ▼            ▼           ▼               ▼
┌─────────┐  ┌────────┐   ┌────────┐   ┌──────────────┐
│   S3    │  │Gemini  │   │   S3   │   │Client Webhook│
│(PDF/XLS/│  │  API   │   │ (JSON) │   │   Endpoint   │
│  JPEG)  │  └────────┘   └────────┘   └──────────────┘
└─────────┘
```

**Components:**
- **API Handler**: Validates requests (including JSON Schema Draft 7 validation), creates jobs, starts Step Functions
- **File Type Detection Task**: Automatically detects document type (PDF, XLS, XLSX, JPEG)
  - Uses file extension + MIME type validation
  - Routes to appropriate processing path via Choice state
  - Updates DynamoDB with detected `inputType`
- **Choice State**: Routes documents based on detected file type
  - **PDF path**: → Doc Type Validation → OCR Task → LLM
  - **JPEG path**: → OCR Task → LLM
  - **Excel path**: → XLS to Markdown Task → LLM
- **OCR Task** (PDF/JPEG): Uses AWS Textract (async API) with Textractor library for markdown extraction
  - Lambda Layer: Textractor + pandas (~32MB) for `to_markdown()` support
  - Features: TABLES, FORMS, LAYOUT, SIGNATURES for structured text extraction
- **XLS to Markdown Task** (Excel only): Converts Excel files to markdown format
  - **Intelligent Header Detection**: Heuristic-based algorithm scores rows to identify header
  - **Metadata Extraction**: Extracts quality record code, client name from specific cells
  - **Markdown Conversion**: Uses pandas `to_markdown()` for clean table formatting
  - **Structure Preservation**: Maintains column relationships and data types
  - Stores result in S3 at `xls2md/{jobId}/result.json` with metadata and markdown text
- **Doc Type Validation Task** (PDF only): Validates document type by checking if expected title (from schema.title) appears in OCR text
  - Returns validation metadata (valid, title_found, reason) for tracking
  - Uses pypdfium2 + Pillow for lightweight PDF text extraction
- **LLM Task**: Calls Google Gemini 2.5 Pro with markdown-formatted document text (from OCR or Excel conversion)
  - Receives markdown from either OCR Task (PDFs) or XLS to Markdown Task (Excel files)
  - Uses identical extraction logic regardless of source format
- **LLM Validation Task**: Validates LLM output against JSON Schema with feedback loop
  - **Feedback Loop Mechanism**: Validation errors are fed back to LLM with context
  - **Self-Correction**: LLM receives error paths and messages to fix issues (e.g., "$.email: invalid format")
  - **Progressive Improvement**: Each retry includes cumulative error context
  - **Retry Limit**: Up to 2 retries (3 total attempts)
  - **Graceful Degradation**: Jobs marked LOW_CONFIDENCE after max retries (no failures)
  - **Session Tracking**: Complete conversation history stored in S3 at `sessions/{jobId}/conversation.json`
- **Persistence Task**: Saves extracted JSON to S3 and updates DynamoDB with results (handles COMPLETED and FAILED statuses)
- **Webhook Task**: Delivers HTTP POST notification to client endpoint with job results (COMPLETED or FAILED)

## Prerequisites

- **Python 3.13+**
- **Docker** (for LocalStack)
- **AWS CLI** configured
- **Google Gemini API Key** ([Get one here](https://ai.google.dev/))

## Quick Start

> 📖 **For detailed deployment instructions, see the [Deployment Guide](docs/deployment-guide.md)**

### 📚 View API Documentation (Swagger UI)

**One-liner to start API documentation:**
```bash
docker compose up -d swagger-ui
```
Then point your browser to [http://localhost:8080](http://localhost:8080)

This is especially helpful for developers to understand the API contract without diving into code. The Swagger UI provides:
- Interactive API documentation
- Request/response examples
- Schema definitions
- Try-it-out functionality

### 1. Clone and Setup

```bash
git clone <repository-url>
cd tai-quality-and-compliance/ai-processors

# Create virtual environment
python3.13 -m venv venv
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

### 2. Configure Environment

```bash
# Copy example environment file
cp .env.example .env

# Edit .env and configure required variables
```

**Required Environment Variables:**

| Variable | Description | Default | Required |
|----------|-------------|---------|----------|
| `GEMINI_API_KEY` | Google Gemini API key for LLM extraction | - | ✅ Yes |
| `GEMINI_API_URL` | Gemini API endpoint URL (override for testing with mock) | `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-pro:generateContent` | No |
| `GEMINI_SSL_VERIFY` | Enable/disable SSL verification for Gemini API (`true`/`false`) | `true` | No |
| `AWS_ENDPOINT_URL` | LocalStack endpoint for local development | `http://localhost:4566` | No |
| `AWS_REGION` | AWS region | `us-east-1` | Yes |
| `JOBS_TABLE_NAME` | DynamoDB table name for job tracking | `JobsTable` | Yes |
| `BUCKET_NAME` | S3 bucket name for storing documents and results | `doc-pipe-poc-bucket` | Yes |
| `IS_LOCAL_DEV` | Use real AWS Textract instead of LocalStack mock (`true`/`false`) | `false` | No |
| `AWS_BRIDGE_BUCKET` | S3 bridge bucket for real Textract (required if `IS_LOCAL_DEV=true`) | - | Conditional |
| `REQUIRE_HTTPS_CALLBACK` | Enforce HTTPS for callback URLs (`true`/`false`) | `true` | No |

**Testing Variables** (for integration tests with mock Gemini API):

| Variable | Description | Default |
|----------|-------------|---------|
| `GEMINI_API_URL` | Set to `http://mock-gemini:5000/v1beta/models/gemini-2.5-pro:generateContent` for tests | - |
| `GEMINI_SSL_VERIFY` | Set to `false` to accept mock server responses | `true` |

**Example `.env` for local development:**
```bash
AWS_ENDPOINT_URL=http://localhost:4566
AWS_REGION=us-east-1
GEMINI_API_KEY=your-actual-api-key-here
JOBS_TABLE_NAME=JobsTable
BUCKET_NAME=doc-pipe-poc-bucket
IS_LOCAL_DEV=true
AWS_BRIDGE_BUCKET=your-real-aws-bucket
```

**Example `.env` for integration tests:**
```bash
AWS_ENDPOINT_URL=http://localhost:4566
AWS_REGION=us-east-1
GEMINI_API_KEY=test-key
GEMINI_API_URL=http://mock-gemini:5000/v1beta/models/gemini-2.5-pro:generateContent
GEMINI_SSL_VERIFY=false
JOBS_TABLE_NAME=JobsTable
BUCKET_NAME=doc-pipe-poc-bucket
```

### 3. Start LocalStack

```bash
# Start LocalStack with required services
docker-compose up -d localstack
```

### 4. Deploy Everything

```bash
# One command to deploy the entire pipeline
./scripts/deploy_all.sh
```

This script will:
- ✅ Create S3 bucket and DynamoDB table
- ✅ Deploy IAM roles
- ✅ Deploy Step Functions state machine
- ✅ Deploy Lambda Layers (Textractor with pandas support)
- ✅ Package and deploy all Lambda functions
- ✅ Deploy API Gateway

### 5. Test the Pipeline

```bash
# Run end-to-end pipeline test
./scripts/test_pipeline.sh

# Or validate everything
./scripts/validate_poc.sh
```

## Usage

### API Endpoints

**Base URL (Lambda Function URL - Primary):**
```bash
aws --endpoint-url=http://localhost:4566 lambda get-function-url-config \
  --function-name api-handler --query 'FunctionUrl' --output text
```

**Base URL (API Gateway - Fallback):** `http://localhost:4566/restapis/{api-id}/dev/_user_request_`

To get your API ID:
```bash
aws --endpoint-url=http://localhost:4566 apigateway get-rest-apis \
  --query 'items[0].id' --output text
```

### Create a Job

```bash
# Get the API endpoint
API_ENDPOINT=$(aws --endpoint-url=http://localhost:4566 lambda get-function-url-config \
  --function-name api-handler --query 'FunctionUrl' --output text 2>/dev/null | sed 's:/*$::')

# Create a job
curl -X POST "${API_ENDPOINT}/jobs" \
  -H "Content-Type: application/json" \
  -d '{
    "fileUrl": "s3://doc-pipe-poc-bucket/test-docs/client_record_small.pdf",
    "callbackUrl": "https://webhook.site/your-unique-id",
    "schema": {
      "title": "Client Record",
      "type": "object",
      "properties": {
        "client_name": {"type": "string"},
        "address": {"type": "string"},
        "main_contacts": {
          "type": "array",
          "items": {
            "type": "object",
            "properties": {
              "name": {"type": "string"},
              "email": {"type": "string", "format": "email"},
              "position": {"type": "string"}
            }
          }
        }
      }
    }
  }'
```

**Note:** The `callbackUrl` is **required**. Get a test webhook URL from [webhook.site](https://webhook.site).

**Supported File Types:**
- **PDF**: `.pdf` files (uses OCR via Textract)
- **JPEG**: `.jpeg`, `.jpg` files (uses OCR via Textract)
- **Excel**: `.xls`, `.xlsx` files (uses pandas-based parsing)

**Schema Requirements:**
- Must be a valid JSON Schema Draft 7
- Must include a `title` property for document type validation (e.g., `"title": "Client Record"`)
- For PDFs: Document will be validated to ensure it matches the expected type before LLM extraction

**Response (202 Accepted):**
```json
{
  "jobId": "abc123def456",
  "status": "PENDING"
}
```

### Get Job Status

```bash
# Get job status (use JOB_ID from previous response)
curl "${API_ENDPOINT}/jobs/abc123def456"
```

**Response (200 OK):**
```json
{
  "jobId": "abc123def456",
  "status": "COMPLETED",
  "callbackUrl": "https://webhook.site/your-unique-id",
  "webhookDelivered": true,
  "webhookDeliveredAt": "2025-10-03T14:32:15Z",
  "inputType": "PDF",
  "confidence": 98.97,
  "resultUrl": "s3://doc-pipe-poc-bucket/results/abc123def456/extracted-data.json",
  "ocrProcessingTimeSeconds": 92.5,
  "llmProcessingTimeSeconds": 221.4,
  "llmTokenUsage": {
    "prompt_tokens": 38967,
    "completion_tokens": 22827
  },
  "validationResult": {
    "validation_status": "VALID",
    "validation_error": null
  },
  "docTypeValidation": {
    "valid": true,
    "title_found": true,
    "reason": null,
    "page_text_preview": "Invoice #12345..."
  }
}
```

**LOW_CONFIDENCE Example:**
```json
{
  "jobId": "def789ghi012",
  "status": "COMPLETED",
  "callbackUrl": "https://webhook.site/your-unique-id",
  "webhookDelivered": true,
  "webhookDeliveredAt": "2025-10-03T14:35:20Z",
  "inputType": "PDF",
  "confidence": 97.50,
  "resultUrl": "s3://doc-pipe-poc-bucket/results/def789ghi012/extracted-data.json",
  "ocrProcessingTimeSeconds": 88.3,
  "llmProcessingTimeSeconds": 315.7,
  "llmTokenUsage": {
    "prompt_tokens": 45231,
    "completion_tokens": 28945
  },
  "docTypeValidation": {
    "valid": true,
    "title_found": true,
    "reason": null,
    "page_text_preview": "Client Information Record..."
  },
  "validationResult": {
    "validation_status": "LOW_CONFIDENCE",
    "validation_error": "$.client_name: Missing required field\n$.email: 'invalid-email' is not a valid email"
  }
}
```

**Status Values:**
- `PENDING`: Job queued, not started
- `RUNNING`: OCR or LLM processing in progress
- `COMPLETED`: Processing finished, results available (check `validationResult` for quality; `docTypeValidation` available for PDFs)
- `FAILED`: Processing failed due to technical error, see `errorMessage`

**Note on Optional Fields:**
- `confidence`, `ocrProcessingTimeSeconds`: Only present for PDF/JPEG (OCR path)
- `docTypeValidation`: Only present for PDF
- Excel files (XLS/XLSX) do not include OCR-related fields

### Retrieve Results

```bash
# Download result from S3
aws --endpoint-url=http://localhost:4566 s3 cp \
  s3://doc-pipe-poc-bucket/results/abc123def456/extracted-data.json \
  ./result.json

# Pretty print
cat result.json | jq .
```

### Webhook Notifications

When your job completes or fails, the system automatically POSTs to your `callbackUrl`:

**Success Payload (PDF example):**
```json
{
  "jobId": "abc123def456",
  "status": "COMPLETED",
  "timestamp": "2025-10-03T14:32:15Z",
  "inputType": "PDF",
  "confidence": 98.97,
  "resultUrl": "s3://bucket/results/abc123def456/extracted-data.json",
  "ocrProcessingTimeSeconds": 92.5,
  "llmProcessingTimeSeconds": 221.4,
  "llmTokenUsage": {
    "prompt_tokens": 38967,
    "completion_tokens": 22827
  },
  "docTypeValidation": {
    "valid": true,
    "title_found": true,
    "reason": null,
    "page_text_preview": "Invoice #12345..."
  },
  "validationResult": {
    "validation_status": "VALID",
    "validation_error": null
  }
}
```

**Failure Payload:**
```json
{
  "jobId": "abc123def456",
  "status": "FAILED",
  "timestamp": "2025-10-03T14:25:00Z",
  "errorMessage": "Textract analysis failed: Invalid document format"
}
```

**Webhook Requirements:**
- Must accept POST requests with `Content-Type: application/json`
- Should respond with 2xx status within 30 seconds
- System retries up to 3 times with 5-second intervals
- HTTPS recommended (HTTP allowed for localhost testing)

## Document Type Validation

Before LLM extraction, the pipeline validates that the submitted document matches the expected type specified in `schema.title`.

### How It Works

1. **Schema Title Required**: Your JSON Schema must include a `title` property (e.g., `"title": "Client Record"`)
2. **Fast Pre-Check**: System extracts first page text using pypdfium2 (lightweight, no full OCR needed)
3. **Title Matching**: Checks if expected title appears in document (case-insensitive, whitespace-normalized)
4. **Metadata Recording**: Validation result included in response for downstream decision-making

### Validation Results

The system returns `docTypeValidation` metadata:
- **valid**: `true` if title found, `false` otherwise
- **title_found**: Whether the expected title was present
- **reason**: Explanation when validation fails (e.g., `"Document type: Expected title 'Invoice' not found in document"`)
- **page_text_preview**: First page text preview for debugging

### Benefits

- **Flexible Processing**: Jobs complete even with document type mismatches
- **Client Control**: Consumers decide how to handle validation failures
- **Full Transparency**: Complete validation metadata available for auditing

## LLM Validation & Feedback Loop

The pipeline includes intelligent JSON Schema validation with a feedback loop mechanism that enables LLM self-correction.

### How It Works

1. **Initial Extraction**: LLM extracts data based on your JSON Schema
2. **Schema Validation**: Output validated against JSON Schema (Draft 7)
3. **Feedback Loop** (if validation fails):
   - Validation errors are formatted with JSON paths and messages
   - System prompt is enriched with error context
   - LLM retries with specific guidance on what to fix
   - Example error: `$.main_contacts[0].email: 'invalid-email' is not a valid email format`

4. **Progressive Improvement**: Each retry includes cumulative error history
5. **Result**:
   - ✅ **VALID**: Passed schema validation
   - ⚠️ **LOW_CONFIDENCE**: Failed after 2 retries (job still completes, includes error details)

### Validation Status in Responses

All completed jobs include a `validationResult` field:

```json
{
  "validationResult": {
    "validation_status": "VALID",
    "validation_error": null
  }
}
```

Or for LOW_CONFIDENCE:

```json
{
  "validationResult": {
    "validation_status": "LOW_CONFIDENCE",
    "validation_error": "$.client_name: Missing required field\n$.email: 'test@' is not a valid email"
  }
}
```

### Session History

Complete conversation history (all retry attempts) is stored in S3:

**Path**: `s3://bucket/conversations/{jobId}/conversation.json`

**Contains**:
- All LLM prompts (system + user)
- All LLM responses
- Validation results for each attempt
- Token usage and timing per attempt
- Cumulative metrics

**Use cases**:
- Debug LOW_CONFIDENCE extractions
- Analyze validation failure patterns
- Train/improve extraction prompts
- Audit trail for compliance

## Document Consolidation

The consolidation pipeline produces a single "Golden Record" from multiple OCR extractions of the same physical product (e.g., medication blister packs captured from different angles or lighting conditions).

### How It Works

1. **Input**: JSON file containing an array of extraction results from the same product
2. **LLM Analysis**: Gemini analyzes all extractions to identify conflicts and OCR errors
3. **Conflict Resolution**: Uses schema validation rules (regex patterns) to determine trustworthy values
4. **Warning Flags**: Unresolvable conflicts are flagged with `hasWarning: true` and `warningMessage` for human review
5. **Golden Record**: Single consolidated output with the most accurate values

### Create a Consolidation Job

```bash
# Get the API endpoint
API_ENDPOINT=$(aws --endpoint-url=http://localhost:4566 lambda get-function-url-config \
  --function-name api-handler --query 'FunctionUrl' --output text 2>/dev/null | sed 's:/*$::')

# Create a consolidation job
curl -X POST "${API_ENDPOINT}/consolidation-jobs" \
  -H "Content-Type: application/json" \
  -d '{
    "fileUrl": "s3://doc-pipe-poc-bucket/extractions/blister-extractions.json",
    "callbackUrl": "https://webhook.site/your-unique-id",
    "schema": {
      "type": "object",
      "properties": {
        "din": {
          "type": "object",
          "properties": {
            "value": {"type": "string", "pattern": "^[0-9]{8}$"},
            "hasWarning": {"type": "boolean"},
            "warningMessage": {"type": "string"}
          }
        },
        "lotNumber": {
          "type": "object",
          "properties": {
            "value": {"type": "string"},
            "hasWarning": {"type": "boolean"},
            "warningMessage": {"type": "string"}
          }
        },
        "expiryDate": {
          "type": "object",
          "properties": {
            "value": {"type": "string", "format": "date"},
            "hasWarning": {"type": "boolean"},
            "warningMessage": {"type": "string"}
          }
        }
      }
    }
  }'
```

### Input File Format

The `fileUrl` must point to a JSON file with this structure:

```json
{
  "documents": [
    {
      "din": "02248123",
      "lotNumber": "ABC123",
      "expiryDate": "2025-12"
    },
    {
      "din": "022481Z3",
      "lotNumber": "A8C123",
      "expiryDate": "2025-12"
    }
  ]
}
```

### Example Output (Golden Record)

```json
{
  "din": {
    "value": "02248123",
    "hasWarning": false,
    "warningMessage": null
  },
  "lotNumber": {
    "value": "ABC123",
    "hasWarning": true,
    "warningMessage": "Conflicting values: 'ABC123' vs 'A8C123'. Selected 'ABC123' based on pattern consistency."
  },
  "expiryDate": {
    "value": "2025-12",
    "hasWarning": false,
    "warningMessage": null
  }
}
```

### Conflict Resolution Strategy

The LLM applies these rules in order of priority:

1. **Schema Validation**: Values matching regex patterns (e.g., DIN: `^[0-9]{8}$`) are preferred
2. **Majority Vote**: When 3+ extractions agree, that value is selected
3. **OCR Error Correction**: Common OCR mistakes are identified (O↔0, l↔1, Z↔2, B↔8)
4. **Flagging**: When no confident resolution exists, `hasWarning: true` is set

### Use Cases

- **Pharmaceutical**: Consolidate medication package data from multiple camera angles
- **Manufacturing**: Merge serial number readings from different lighting conditions
- **Quality Control**: Reconcile product specifications from multiple inspection points

## Development Workflow

### Using Makefile (Recommended)

For convenience, use these Makefile commands to streamline your development workflow:

```bash
# Run unit tests only (fast, no external dependencies)
make test-unit-all

# Deploy infrastructure and run integration tests
make test-integration-all

# Deploy infrastructure and upload test fixtures
make test-integration-setup

# Deploy all infrastructure with environment variables
make deploy-all
```

The Makefile automatically loads environment variables from `.env.integration.test` for integration tests.

### Manual Commands

If you prefer to run commands manually or need more control, see detailed instructions below and in [TESTING.md](TESTING.md).

## Testing

See [TESTING.md](TESTING.md) for comprehensive testing documentation, troubleshooting, and best practices.

### Unit Tests

```bash
# Run unit tests only (no external dependencies)
pytest tests/unit/ -v

# Run with coverage
pytest tests/unit/ --cov=src --cov-report=html
```

### Integration Tests

Integration tests use a **mock Gemini API server** to avoid real API calls and costs.

**Setup:**
1. Configure test environment variables in `.env`:
   ```bash
   GEMINI_API_URL=http://mock-gemini:5000/v1beta/models/gemini-2.5-pro:generateContent
   GEMINI_SSL_VERIFY=false
   ```

2. Start test infrastructure (LocalStack + mock Gemini):
   ```bash
   docker compose -f docker-compose-tests.yml up -d
   ```

3. Deploy lambdas and infrastructure:
   ```bash
   ./scripts/deploy_all.sh
   ```

4. Run integration tests:
   ```bash
   pytest tests/integration/ -v
   ```

**Mock Gemini API:**
- Flask server at `mock-gemini:5000` inside Docker network
- Returns fixed JSON responses for testing
- No real API calls or costs
- Logs all requests for debugging

**Clean up:**
```bash
docker compose -f docker-compose-tests.yml down -v
```

### End-to-End Tests

```bash
# Run E2E tests (requires real Gemini API key)
pytest tests/e2e/ -v
```

### All Tests

```bash
# Run all tests
pytest tests/ -v

# Run with coverage report
pytest tests/ --cov=src --cov-report=html
```

## Deployment

### LocalStack (Development)

```bash
# Full deployment
./scripts/deploy_all.sh

# Update single Lambda
./scripts/package_lambda.sh llm_task
aws --endpoint-url=http://localhost:4566 lambda update-function-code \
  --function-name llm-task \
  --zip-file fileb://dist/llm_task.zip
```

### Development / Production AWS

**Key differences:**
- Remove `AWS_ENDPOINT_URL` environment variable
- Use real AWS credentials and region
- Configure API Gateway custom domain and authentication
- Set up CloudWatch alarms and monitoring
- Enable X-Ray tracing for distributed tracing

## Modular Architecture

The system is designed for easy extensibility:

### Replace OCR Module

Edit `src/lambdas/ocr_task/handler.py`:

```python
# Instead of Textract
from your_ocr_provider import OCRClient

def lambda_handler(event, context):
    client = OCRClient()
    result = client.process_document(file_url)
    # Return same OCRResult contract
```

### Replace LLM Module

Edit `src/lambdas/llm_task/handler.py`:

```python
# Instead of Gemini
from your_llm_provider import LLMClient

def lambda_handler(event, context):
    client = LLMClient()
    result = client.extract_structured_data(raw_text, schema)
    # Return same LLMResult contract
```

### Add Human-in-the-Loop

Edit `src/step_functions/definitions/ocr_llm_pipeline.asl.json`:

```json
{
  "Comment": "Add Choice state after LLM",
  "States": {
    "LLMTask": {...},
    "CheckConfidence": {
      "Type": "Choice",
      "Choices": [{
        "Variable": "$.confidence",
        "NumericLessThan": 95,
        "Next": "ManualReview"
      }],
      "Default": "PersistenceTask"
    },
    "ManualReview": {
      "Type": "Task",
      "Resource": "arn:aws:states:::lambda:invoke.waitForTaskToken",
      ...
    }
  }
}
```

### Common Issues

**LocalStack not responding:**
```bash
docker restart localstack
# Wait 10s for services to initialize
```

**Lambda timeout:**
```bash
# Increase timeout
aws --endpoint-url=http://localhost:4566 lambda update-function-configuration \
  --function-name llm-task \
  --timeout 900
```

**API Gateway 502 error:**
```bash
# Check Lambda logs
aws --endpoint-url=http://localhost:4566 logs tail \
  /aws/lambda/api-handler --follow
```

**Job stuck in RUNNING:**
```bash
# Check Step Functions execution
aws --endpoint-url=http://localhost:4566 stepfunctions list-executions \
  --state-machine-arn arn:aws:states:us-east-1:000000000000:stateMachine:ocr-llm-pipeline

# Get execution details
aws --endpoint-url=http://localhost:4566 stepfunctions describe-execution \
  --execution-arn <execution-arn>
```

**Lambda Layer issues:**
```bash
# Verify layer exists
aws --endpoint-url=http://localhost:4566 lambda list-layer-versions \
  --layer-name textractor-pandas-layer

# Check if layer attached to ocr-task
aws --endpoint-url=http://localhost:4566 lambda get-function-configuration \
  --function-name ocr-task --query 'Layers[*].Arn'

# Rebuild and redeploy layer
./scripts/build_textractor_layer.sh
./scripts/deploy_textractor_layer.sh
```

## Performance Benchmarks

Based on testing with Client Record document (73 pages):

| Metric | Value |
|--------|-------|
| **OCR Time** | 189.8s (~2.6s/page) |
| **LLM Time** | 213.5s (40K tokens) |
| **Total** | 403.3s (~6.7 minutes) |
| **Confidence** | 98.97% |
| **Prompt Tokens** | 40,018 |
| **Completion Tokens** | 23,174 |

Small documents (1-5 pages) typically complete in under 60 seconds.

**Markdown Extraction Benefits:**
- Preserves document structure (tables, headers, lists)
- Improves LLM extraction accuracy for structured data
- Better handling of multi-column layouts and forms

### Validation Performance

With feedback loop enabled:
- **First attempt success rate**: ~85% (valid schema)
- **After 1 retry**: ~95% (with error context)
- **After 2 retries**: ~98% (cumulative feedback)
- **LOW_CONFIDENCE rate**: ~2% (persistent validation failures)

## Known Limitations

- **LocalStack Textract**: May mock responses; use real AWS for production
- **No Authentication**: Beyond API key (future enhancement)

## Project Structure

```
ai-processors/
├── src/
│   ├── lambdas/
│   │   ├── api_handler/                 # API Gateway integration
│   │   ├── file_type_detection_task/    # File type detection (PDF/XLS/XLSX)
│   │   ├── ocr_task/                    # Textract OCR processing (PDFs, uses Layer)
│   │   ├── xls_to_markdown_task/        # Excel to Markdown conversion (header detection)
│   │   ├── doc_type_validation_task/    # Document type validation (PDFs only)
│   │   ├── llm_task/                    # Gemini LLM extraction
│   │   ├── llm_validation_task/         # JSON Schema validation with feedback
│   │   ├── persistence_task/            # Result storage
│   │   └── webhook_task/                # Webhook delivery
│   ├── shared/                          # Shared modules (models, services, utils)
│   └── step_functions/
│       └── definitions/                 # State machine JSON with Choice routing
├── tests/
│   ├── unit/                            # Unit tests
│   ├── integration/                     # Integration tests
│   ├── e2e/                             # End-to-end tests
│   └── fixtures/                        # Test data (PDFs, schemas)
├── scripts/                             # Deployment and utility scripts
├── docs/                                # Documentation
└── README.md
```

## Documentation

- [TESTING.md](TESTING.md) - Testing guide
- [deployment-guide.md](docs/deployment-guide.md) - Local and production deployment guide
- [confidence-score-guide.md](docs/confidence-score-guide.md) - Field-level confidence scoring for extractions