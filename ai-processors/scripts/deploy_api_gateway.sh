#!/bin/bash
set -e

# Deploy REST API Gateway to LocalStack
# Note: HTTP API (apigatewayv2) requires LocalStack Pro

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
ACCOUNT_ID="000000000000"
API_NAME="doc-pipe-api"
API_DESCRIPTION="Document Processing Pipeline API"
STAGE_NAME="dev"
LAMBDA_FUNCTION="api-handler"

GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}Creating REST API Gateway...${NC}"

# Step 12: Create REST API
API_ID=$(aws --endpoint-url="$ENDPOINT_URL" apigateway get-rest-apis \
    --query "items[?name=='${API_NAME}'].id" --output text 2>/dev/null || echo "")

if [ -z "$API_ID" ]; then
    API_ID=$(aws --endpoint-url="$ENDPOINT_URL" apigateway create-rest-api \
        --name "$API_NAME" \
        --description "$API_DESCRIPTION" \
        --query 'id' --output text)
    echo -e "${GREEN}✓ REST API created: ${API_ID}${NC}"
else
    echo "REST API already exists: ${API_ID}"
fi

# Step 14: Get root resource ID
ROOT_ID=$(aws --endpoint-url="$ENDPOINT_URL" apigateway get-resources \
    --rest-api-id "$API_ID" \
    --query 'items[?path==`/`].id' --output text)

# Step 15: Create /jobs resource
JOBS_ID=$(aws --endpoint-url="$ENDPOINT_URL" apigateway get-resources \
    --rest-api-id "$API_ID" \
    --query 'items[?pathPart==`jobs`].id' --output text 2>/dev/null || echo "")

if [ -z "$JOBS_ID" ]; then
    JOBS_ID=$(aws --endpoint-url="$ENDPOINT_URL" apigateway create-resource \
        --rest-api-id "$API_ID" \
        --parent-id "$ROOT_ID" \
        --path-part jobs \
        --query 'id' --output text)
fi

# Step 16: Create POST /jobs method
aws --endpoint-url="$ENDPOINT_URL" apigateway put-method \
    --rest-api-id "$API_ID" \
    --resource-id "$JOBS_ID" \
    --http-method POST \
    --authorization-type NONE > /dev/null || true

aws --endpoint-url="$ENDPOINT_URL" apigateway put-integration \
    --rest-api-id "$API_ID" \
    --resource-id "$JOBS_ID" \
    --http-method POST \
    --type AWS_PROXY \
    --integration-http-method POST \
    --uri "arn:aws:apigateway:${REGION}:lambda:path/2015-03-31/functions/arn:aws:lambda:${REGION}:${ACCOUNT_ID}:function:${LAMBDA_FUNCTION}/invocations" > /dev/null || true

# Step 17: Create /jobs/{jobId} resource
JOBID_ID=$(aws --endpoint-url="$ENDPOINT_URL" apigateway get-resources \
    --rest-api-id "$API_ID" \
    --query 'items[?pathPart==`{jobId}`].id' --output text 2>/dev/null || echo "")

if [ -z "$JOBID_ID" ]; then
    JOBID_ID=$(aws --endpoint-url="$ENDPOINT_URL" apigateway create-resource \
        --rest-api-id "$API_ID" \
        --parent-id "$JOBS_ID" \
        --path-part '{jobId}' \
        --query 'id' --output text)
fi

# Step 18: Create GET /jobs/{jobId} method
aws --endpoint-url="$ENDPOINT_URL" apigateway put-method \
    --rest-api-id "$API_ID" \
    --resource-id "$JOBID_ID" \
    --http-method GET \
    --authorization-type NONE \
    --request-parameters method.request.path.jobId=true > /dev/null || true

aws --endpoint-url="$ENDPOINT_URL" apigateway put-integration \
    --rest-api-id "$API_ID" \
    --resource-id "$JOBID_ID" \
    --http-method GET \
    --type AWS_PROXY \
    --integration-http-method POST \
    --uri "arn:aws:apigateway:${REGION}:lambda:path/2015-03-31/functions/arn:aws:lambda:${REGION}:${ACCOUNT_ID}:function:${LAMBDA_FUNCTION}/invocations" > /dev/null || true

# Step 19: Deploy API to dev stage
aws --endpoint-url="$ENDPOINT_URL" apigateway create-deployment \
    --rest-api-id "$API_ID" \
    --stage-name "$STAGE_NAME" > /dev/null || true

echo -e "${GREEN}✓ API Gateway deployed${NC}"
echo ""
echo "API Endpoints:"
echo "  POST http://${API_ID}.execute-api.localhost.localstack.cloud:4566/${STAGE_NAME}/jobs"
echo "  GET  http://${API_ID}.execute-api.localhost.localstack.cloud:4566/${STAGE_NAME}/jobs/{jobId}"
