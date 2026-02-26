#!/bin/bash
set -e

# Deploy IAM roles for Lambda and Step Functions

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

# Colors for output
GREEN='\033[0;32m'
NC='\033[0m'

echo "Creating IAM roles..."

# Lambda execution role
if aws --endpoint-url=$ENDPOINT_URL --region $REGION iam get-role --role-name lambda-execution-role 2>/dev/null; then
    echo "Lambda execution role already exists"
else
    aws --endpoint-url=$ENDPOINT_URL --region $REGION iam create-role \
      --role-name lambda-execution-role \
      --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}' > /dev/null
    echo -e "${GREEN}✓ Lambda execution role created${NC}"
fi

# Step Functions role
if aws --endpoint-url=$ENDPOINT_URL --region $REGION iam get-role --role-name step-functions-role 2>/dev/null; then
    echo "Step Functions role already exists"
else
    aws --endpoint-url=$ENDPOINT_URL --region $REGION iam create-role \
      --role-name step-functions-role \
      --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"states.amazonaws.com"},"Action":"sts:AssumeRole"}]}' > /dev/null
    echo -e "${GREEN}✓ Step Functions role created${NC}"
fi
