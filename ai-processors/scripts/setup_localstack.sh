#!/bin/bash
set -e

# Accept .env file name as first parameter (default: .env)
ENV_FILE="${1:-.env}"

# Load .env file if it exists (using set -a to export all variables)
if [ -f "${ENV_FILE}" ]; then
    set -a
    source "${ENV_FILE}"
    set +a
fi

ENDPOINT_URL="http://localhost:4566"
REGION="${AWS_REGION:-eu-central-1}"
BUCKET_NAME="${BUCKET_NAME:-doc-pipe-poc-bucket}"
TABLE_NAME="JobsTable"

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo "=========================================="
echo "Setting up LocalStack resources"
echo "=========================================="

# Create S3 bucket for documents and results
echo "Checking S3 bucket: ${BUCKET_NAME}..."
if aws --endpoint-url=$ENDPOINT_URL s3 ls s3://${BUCKET_NAME} &>/dev/null; then
    echo -e "${YELLOW}✓ S3 bucket already exists: ${BUCKET_NAME}${NC}"
else
    aws --endpoint-url=$ENDPOINT_URL s3 mb s3://${BUCKET_NAME}
    echo -e "${GREEN}✓ S3 bucket created: ${BUCKET_NAME}${NC}"
fi

# Create DynamoDB JobsTable with proper schema
echo "Checking DynamoDB table: ${TABLE_NAME}..."
if aws --endpoint-url=$ENDPOINT_URL --region $REGION dynamodb describe-table --table-name ${TABLE_NAME} &>/dev/null; then
    echo -e "${YELLOW}✓ DynamoDB table already exists: ${TABLE_NAME}${NC}"
else
    aws --endpoint-url=$ENDPOINT_URL --region $REGION dynamodb create-table \
      --table-name ${TABLE_NAME} \
      --attribute-definitions AttributeName=jobId,AttributeType=S \
      --key-schema AttributeName=jobId,KeyType=HASH \
      --billing-mode PAY_PER_REQUEST > /dev/null
    echo -e "${GREEN}✓ DynamoDB table created: ${TABLE_NAME}${NC}"
fi

echo ""
echo "=========================================="
echo -e "${GREEN}LocalStack resources initialized successfully${NC}"
echo "=========================================="
