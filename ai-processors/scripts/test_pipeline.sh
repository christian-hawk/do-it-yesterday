#!/bin/bash
set -e

# End-to-end pipeline test script
# Tests document processing from Lambda Function URL (or API Gateway) through to completion
# Usage: ./test_pipeline.sh [CALLBACK_URL] (may generate one at webhook.site)

ENDPOINT_URL="http://localhost:4566"
REGION="eu-central-1"
BUCKET_NAME="doc-pipe-poc-bucket"
TABLE_NAME="JobsTable"

# Callback URL (optional parameter, defaults to httpbin.org)
CALLBACK_URL="${1:-https://httpbin.org/anything}"

GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${BLUE}================================${NC}"
echo -e "${BLUE}Testing OCR + LLM Pipeline${NC}"
echo -e "${BLUE}================================${NC}"
echo ""

# Get Lambda Function URL or API Gateway
echo -e "${BLUE}[1/5] Getting API endpoint...${NC}"

# Try Lambda Function URL first
FUNCTION_URL=$(aws --endpoint-url="$ENDPOINT_URL" --region "$REGION" lambda get-function-url-config \
    --function-name api-handler --query 'FunctionUrl' --output text 2>/dev/null || echo "")

if [ -n "$FUNCTION_URL" ] && [ "$FUNCTION_URL" != "None" ]; then
    echo -e "${GREEN}✓ Using Lambda Function URL${NC}"
    # Remove trailing slash if present
    API_ENDPOINT="${FUNCTION_URL%/}"
else
    # Fall back to API Gateway
    API_ID=$(aws --endpoint-url="$ENDPOINT_URL" --region "$REGION" apigateway get-rest-apis \
        --query 'items[0].id' --output text 2>/dev/null)

    if [ -z "$API_ID" ] || [ "$API_ID" == "None" ]; then
        echo -e "${RED}Error: Neither Lambda Function URL nor API Gateway found${NC}"
        echo "Run ./scripts/deploy_all.sh first"
        exit 1
    fi

    echo -e "${GREEN}✓ Using API Gateway (ID: ${API_ID})${NC}"
    API_ENDPOINT="http://${API_ID}.execute-api.localhost.localstack.cloud:4566/dev"
fi
echo ""

# Upload test document to S3
echo -e "${BLUE}[2/5] Uploading test document...${NC}"
TEST_FILE="tests/fixtures/pdfs/sample_invoice.pdf"

if [ ! -f "$TEST_FILE" ]; then
    echo -e "${YELLOW}Warning: Test file not found: ${TEST_FILE}${NC}"
    echo "Using placeholder S3 URI for testing"
    S3_URI="s3://${BUCKET_NAME}/test/sample_invoice.pdf"
else
    aws --endpoint-url="$ENDPOINT_URL" --region "$REGION" s3 cp "$TEST_FILE" \
        "s3://${BUCKET_NAME}/test/sample_invoice.pdf" > /dev/null
    S3_URI="s3://${BUCKET_NAME}/test/sample_invoice.pdf"
    echo -e "${GREEN}✓ Document uploaded: ${S3_URI}${NC}"
fi
echo ""

# Submit job via API endpoint
echo -e "${BLUE}[3/5] Submitting job...${NC}"
echo "API Endpoint: ${API_ENDPOINT}"
echo "Callback URL: ${CALLBACK_URL}"
RESPONSE=$(curl -s -X POST "${API_ENDPOINT}/jobs" \
    -H "Content-Type: application/json" \
    -d '{
      "fileUrl": "'"${S3_URI}"'",
      "callbackUrl": "'"${CALLBACK_URL}"'",
      "schema": {
        "$schema": "https://json-schema.org/draft/2020-12/schema",
        "title": "Invoice",
        "type": "object",
        "properties": {
          "invoice_number": {
            "type": "string",
            "description": "Unique invoice identifier"
          },
          "date": {
            "type": "string",
            "format": "date",
            "description": "Invoice date"
          },
          "total": {
            "type": "number",
            "description": "Total invoice amount"
          },
          "items": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "description": {"type": "string"},
                "quantity": {"type": "integer"},
                "price": {"type": "number"}
              },
              "required": ["description", "quantity", "price"]
            }
          }
        },
        "required": ["invoice_number", "total"]
      }
    }')

JOB_ID=$(echo "$RESPONSE" | grep -o '"jobId"[[:space:]]*:[[:space:]]*"[^"]*"' | cut -d'"' -f4 || echo "")

if [ -z "$JOB_ID" ]; then
    echo -e "${RED}Error: Failed to create job${NC}"
    echo "Response: $RESPONSE"
    exit 1
fi

echo -e "${GREEN}✓ Job created: ${JOB_ID}${NC}"
echo ""

# Poll job status
echo -e "${BLUE}[4/5] Polling job status...${NC}"
MAX_ATTEMPTS=60
ATTEMPT=0
STATUS=""

while [ $ATTEMPT -lt $MAX_ATTEMPTS ]; do
    ATTEMPT=$((ATTEMPT + 1))

    STATUS_RESPONSE=$(curl -s "${API_ENDPOINT}/jobs/${JOB_ID}")
    STATUS=$(echo "$STATUS_RESPONSE" | grep -o '"status"[[:space:]]*:[[:space:]]*"[^"]*"' | cut -d'"' -f4 || echo "")

    echo -e "  Attempt ${ATTEMPT}/${MAX_ATTEMPTS}: Status = ${STATUS}"

    if [ "$STATUS" == "COMPLETED" ] || [ "$STATUS" == "FAILED" ]; then
        break
    fi

    sleep 2
done

if [ "$STATUS" == "COMPLETED" ]; then
    echo -e "${GREEN}✓ Job completed successfully${NC}"
elif [ "$STATUS" == "FAILED" ]; then
    echo -e "${RED}✗ Job failed${NC}"
    echo "Response: $STATUS_RESPONSE"
    exit 1
else
    echo -e "${YELLOW}Warning: Job did not complete in time (status: ${STATUS})${NC}"
fi
echo ""

# Validate results in DynamoDB
echo -e "${BLUE}[5/5] Validating results...${NC}"
ITEM=$(aws --endpoint-url="$ENDPOINT_URL" --region "$REGION" dynamodb get-item \
    --table-name "$TABLE_NAME" \
    --key "{\"jobId\": {\"S\": \"${JOB_ID}\"}}" \
    --query 'Item' --output json 2>/dev/null || echo "")

if [ -z "$ITEM" ] || [ "$ITEM" == "null" ]; then
    echo -e "${RED}✗ Job not found in DynamoDB${NC}"
    exit 1
fi

echo -e "${GREEN}✓ Job found in DynamoDB${NC}"

# Extract webhook delivery status
WEBHOOK_DELIVERED=$(echo "$ITEM" | grep -o '"webhookDelivered"[[:space:]]*:[[:space:]]*{[[:space:]]*"BOOL"[[:space:]]*:[[:space:]]*[^}]*}' | grep -o 'true\|false' || echo "unknown")
WEBHOOK_TIME=$(echo "$ITEM" | grep -o '"webhookDeliveredAt"[[:space:]]*:[[:space:]]*{[[:space:]]*"S"[[:space:]]*:[[:space:]]*"[^"]*"' | cut -d'"' -f6 || echo "")

echo ""

# Summary
echo -e "${GREEN}================================${NC}"
echo -e "${GREEN}Pipeline Test Complete!${NC}"
echo -e "${GREEN}================================${NC}"
echo ""
echo "Job ID: ${JOB_ID}"
echo "Status: ${STATUS}"
echo "Callback URL: ${CALLBACK_URL}"
if [ "$WEBHOOK_DELIVERED" == "true" ]; then
    echo -e "Webhook Status: ${GREEN}✓ Delivered${NC}"
    [ -n "$WEBHOOK_TIME" ] && echo "Webhook Time: ${WEBHOOK_TIME}"
    if [[ "$CALLBACK_URL" == *"httpbin.org"* ]]; then
        echo -e "${BLUE}Note: httpbin.org/anything echoes back the webhook payload for manual verification${NC}"
    fi
elif [ "$WEBHOOK_DELIVERED" == "false" ]; then
    echo -e "Webhook Status: ${YELLOW}✗ Not delivered (non-blocking)${NC}"
else
    echo "Webhook Status: Unknown"
fi
echo ""
echo "View full results:"
echo "  aws --endpoint-url=${ENDPOINT_URL} --region ${REGION} dynamodb get-item \\"
echo "    --table-name ${TABLE_NAME} \\"
echo "    --key '{\"jobId\": {\"S\": \"${JOB_ID}\"}}'"
