#!/bin/bash
set -e

# Delete all Lambda functions from LocalStack

ENDPOINT_URL="http://localhost:4566"

GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Lambda function names
LAMBDA_FUNCTIONS=(
    "api-handler"
    "file-type-detection-task"
    "doc-type-validation-task"
    "ocr-task"
    "xls-to-markdown-task"
    "llm-task"
    "llm-validation-task"
    "persistence-task"
    "webhook-task"
)

delete_lambda() {
    local function_name="$1"

    if aws --endpoint-url="$ENDPOINT_URL" lambda get-function --function-name "$function_name" &>/dev/null; then
        echo "Deleting ${function_name}..."
        aws --endpoint-url="$ENDPOINT_URL" lambda delete-function --function-name "$function_name" > /dev/null
        echo -e "${GREEN}✓ ${function_name} deleted${NC}"
    else
        echo -e "${YELLOW}⊘ ${function_name} does not exist${NC}"
    fi
}

echo "=========================================="
echo "Deleting Lambda functions from LocalStack"
echo "Endpoint: ${ENDPOINT_URL}"
echo "=========================================="

for func in "${LAMBDA_FUNCTIONS[@]}"; do
    delete_lambda "$func"
done

echo ""
echo "=========================================="
echo -e "${GREEN}Lambda cleanup completed!${NC}"
echo "=========================================="
