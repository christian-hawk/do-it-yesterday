#!/bin/bash
# POC Validation Script
# Verifies all components are deployed and working correctly

# Note: Don't use 'set -e' - we want to run all validations even if some fail

ENDPOINT_URL="http://localhost:4566"
REGION="${AWS_REGION:-eu-central-1}"
BUCKET_NAME="doc-pipe-poc-bucket"
TABLE_NAME="JobsTable"
STATE_MACHINE_NAME="ocr-llm-pipeline"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Counters
PASSED=0
FAILED=0

echo "=========================================="
echo "🔍 POC Validation Starting..."
echo "=========================================="
echo ""

# Function to check status
check() {
    local test_name="$1"
    local command="$2"

    echo -n "Testing: $test_name... "

    if eval "$command" > /dev/null 2>&1; then
        echo -e "${GREEN}✅ PASS${NC}"
        ((PASSED++))
        return 0
    else
        echo -e "${RED}❌ FAIL${NC}"
        ((FAILED++))
        return 1
    fi
}

# 1. Check LocalStack is running
echo "=== 1. Infrastructure Checks ==="
check "LocalStack running" "docker ps | grep -q localstack"

if [ $FAILED -eq 0 ]; then
    check "LocalStack responding" "curl -s http://localhost:4566/_localstack/health > /dev/null"
fi

# 2. Check S3 bucket exists
check "S3 bucket exists" "aws --endpoint-url=$ENDPOINT_URL --region $REGION s3 ls s3://$BUCKET_NAME > /dev/null 2>&1"

# 3. Check DynamoDB table exists
check "DynamoDB table exists" "aws --endpoint-url=$ENDPOINT_URL --region $REGION dynamodb describe-table --table-name $TABLE_NAME > /dev/null 2>&1"

# 4. Check Lambda functions
echo ""
echo "=== 2. Lambda Function Checks ==="
check "api-handler deployed" "aws --endpoint-url=$ENDPOINT_URL --region $REGION lambda get-function --function-name api-handler > /dev/null 2>&1"
check "file-type-detection-task deployed" "aws --endpoint-url=$ENDPOINT_URL --region $REGION lambda get-function --function-name file-type-detection-task > /dev/null 2>&1"
check "doc-type-validation-task deployed" "aws --endpoint-url=$ENDPOINT_URL --region $REGION lambda get-function --function-name doc-type-validation-task > /dev/null 2>&1"
check "ocr-task deployed" "aws --endpoint-url=$ENDPOINT_URL --region $REGION lambda get-function --function-name ocr-task > /dev/null 2>&1"
check "xls-to-markdown-task deployed" "aws --endpoint-url=$ENDPOINT_URL --region $REGION lambda get-function --function-name xls-to-markdown-task > /dev/null 2>&1"
check "llm-task deployed" "aws --endpoint-url=$ENDPOINT_URL --region $REGION lambda get-function --function-name llm-task > /dev/null 2>&1"
check "llm-validation-task deployed" "aws --endpoint-url=$ENDPOINT_URL --region $REGION lambda get-function --function-name llm-validation-task > /dev/null 2>&1"
check "persistence-task deployed" "aws --endpoint-url=$ENDPOINT_URL --region $REGION lambda get-function --function-name persistence-task > /dev/null 2>&1"
check "webhook-task deployed" "aws --endpoint-url=$ENDPOINT_URL --region $REGION lambda get-function --function-name webhook-task > /dev/null 2>&1"

# 4.5. Check Lambda Layers
echo ""
echo "=== 2.5. Lambda Layer Checks ==="
LAYER_NAME="textractor-pandas-layer"

# Check if layer exists
LAYER_ARN=$(aws --endpoint-url=$ENDPOINT_URL --region $REGION lambda list-layer-versions \
    --layer-name "$LAYER_NAME" \
    --query 'LayerVersions[0].LayerVersionArn' --output text 2>/dev/null || echo "")

if [ -n "$LAYER_ARN" ] && [ "$LAYER_ARN" != "None" ]; then
    echo -e "${GREEN}✅ PASS${NC} Textractor layer exists (ARN: ${LAYER_ARN:0:60}...)"
    ((PASSED++))

    # Check if layer is attached to ocr-task
    echo -n "Testing: Layer attached to ocr-task... "
    ATTACHED_LAYERS=$(aws --endpoint-url=$ENDPOINT_URL --region $REGION lambda get-function-configuration \
        --function-name ocr-task \
        --query 'Layers[*].Arn' --output text 2>/dev/null || echo "")

    if echo "$ATTACHED_LAYERS" | grep -q "$LAYER_NAME"; then
        echo -e "${GREEN}✅ PASS${NC}"
        ((PASSED++))
    else
        echo -e "${RED}❌ FAIL${NC}"
        echo "   Layer not attached to ocr-task function"
        ((FAILED++))
    fi
else
    echo -e "${RED}❌ FAIL${NC} Textractor layer not found"
    echo "   Run: ./scripts/deploy_textractor_layer.sh"
    ((FAILED++))
fi

# 5. Check Step Functions
echo ""
echo "=== 3. Step Functions Checks ==="
check "State machine exists" "aws --endpoint-url=$ENDPOINT_URL --region $REGION stepfunctions list-state-machines | grep -q $STATE_MACHINE_NAME"

# Get state machine ARN
STATE_MACHINE_ARN=$(aws --endpoint-url=$ENDPOINT_URL --region $REGION stepfunctions list-state-machines \
    --query "stateMachines[?name=='$STATE_MACHINE_NAME'].stateMachineArn" \
    --output text 2>/dev/null || echo "")

if [ -n "$STATE_MACHINE_ARN" ]; then
    check "State machine is ACTIVE" "aws --endpoint-url=$ENDPOINT_URL --region $REGION stepfunctions describe-state-machine \
        --state-machine-arn $STATE_MACHINE_ARN | grep -q ACTIVE"
fi

# 6. Check API Gateway
echo ""
echo "=== 4. API Gateway Checks ==="
API_ID=$(aws --endpoint-url=$ENDPOINT_URL --region $REGION apigateway get-rest-apis \
    --query 'items[0].id' --output text 2>/dev/null || echo "")

if [ -n "$API_ID" ] && [ "$API_ID" != "None" ]; then
    echo -e "${GREEN}✅ PASS${NC} API Gateway exists (ID: $API_ID)"
    ((PASSED++))

    # Check stage
    check "API deployed to dev stage" "aws --endpoint-url=$ENDPOINT_URL --region $REGION apigateway get-stages \
        --rest-api-id $API_ID | grep -q dev"
else
    echo -e "${RED}❌ FAIL${NC} API Gateway not found"
    ((FAILED++))
fi

# 7. Check test fixtures
echo ""
echo "=== 5. Test Fixtures Checks ==="
check "Test documents uploaded" "aws --endpoint-url=$ENDPOINT_URL --region $REGION s3 ls s3://$BUCKET_NAME/test-docs/ | grep -q pdf"
check "Test schemas uploaded" "aws --endpoint-url=$ENDPOINT_URL --region $REGION s3 ls s3://$BUCKET_NAME/test-schemas/ | grep -q json"

# 8. Check environment variables
echo ""
echo "=== 6. Environment Variables ==="

# Load .env file if it exists
if [ -f .env ]; then
    export $(grep -v '^#' .env | grep GEMINI_API_KEY | xargs) 2>/dev/null || true
fi

if [ -n "$GEMINI_API_KEY" ]; then
    echo -e "${GREEN}✅ PASS${NC} GEMINI_API_KEY is set"
    ((PASSED++))
else
    echo -e "${YELLOW}⚠️  WARN${NC} GEMINI_API_KEY not set (required for LLM task)"
fi

# 9. End-to-end API test
echo ""
echo "=== 7. End-to-End API Test ==="

# Try Lambda Function URL first (primary method)
FUNCTION_URL=$(aws --endpoint-url=$ENDPOINT_URL --region $REGION lambda get-function-url-config \
    --function-name api-handler --query 'FunctionUrl' --output text 2>/dev/null || echo "")

if [ -n "$FUNCTION_URL" ] && [ "$FUNCTION_URL" != "None" ]; then
    # Remove trailing slash
    API_ENDPOINT="${FUNCTION_URL%/}"
    echo "Using Lambda Function URL"
elif [ -n "$API_ID" ] && [ "$API_ID" != "None" ]; then
    # Fallback to API Gateway
    API_ENDPOINT="http://localhost:4566/restapis/$API_ID/dev/_user_request_"
    echo "Using API Gateway (fallback)"
else
    echo -e "${YELLOW}⚠️  SKIP${NC} Neither Lambda Function URL nor API Gateway available for E2E test"
    API_ENDPOINT=""
fi

if [ -n "$API_ENDPOINT" ]; then
    # Test POST /jobs with simple schema
    echo -n "Testing: POST /jobs creates job... "

    RESPONSE=$(curl -s -X POST "$API_ENDPOINT/jobs" \
        -H "Content-Type: application/json" \
        -d '{
            "fileUrl": "s3://'"$BUCKET_NAME"'/test-docs/client_record_small.pdf",
            "callbackUrl": "https://httpbin.org/anything",
            "schema": {
                "type": "object",
                "properties": {
                    "client_name": {"type": "string"}
                }
            }
        }' 2>/dev/null)

    JOB_ID=$(echo "$RESPONSE" | grep -o '"jobId"[[:space:]]*:[[:space:]]*"[^"]*"' | cut -d'"' -f4)

    if [ -n "$JOB_ID" ]; then
        echo -e "${GREEN}✅ PASS${NC} (Job ID: ${JOB_ID:0:8}...)"
        ((PASSED++))

        # Test GET /jobs/{jobId}
        echo -n "Testing: GET /jobs/{jobId} returns status... "
        STATUS_RESPONSE=$(curl -s "$API_ENDPOINT/jobs/$JOB_ID" 2>/dev/null)

        if echo "$STATUS_RESPONSE" | grep -q '"status"'; then
            echo -e "${GREEN}✅ PASS${NC}"
            ((PASSED++))

            # Show job status
            STATUS=$(echo "$STATUS_RESPONSE" | grep -o '"status"[[:space:]]*:[[:space:]]*"[^"]*"' | cut -d'"' -f4)
            echo "   Current status: $STATUS"
        else
            echo -e "${RED}❌ FAIL${NC}"
            ((FAILED++))
        fi
    else
        echo -e "${RED}❌ FAIL${NC}"
        echo "   Response: $RESPONSE"
        ((FAILED++))
    fi
fi

# 10. Summary
echo ""
echo "=========================================="
echo "📊 Validation Summary"
echo "=========================================="
echo -e "Total Tests: $((PASSED + FAILED))"
echo -e "${GREEN}Passed: $PASSED${NC}"
echo -e "${RED}Failed: $FAILED${NC}"
echo ""

if [ $FAILED -eq 0 ]; then
    echo -e "${GREEN}🎉 All validations passed!${NC}"
    echo ""
    echo "API Endpoint: $API_ENDPOINT"
    echo ""
    echo "Next steps:"
    echo "  1. Run E2E tests: pytest tests/e2e/ -v"
    echo "  2. Test with curl: curl $API_ENDPOINT/jobs/{jobId}"
    echo "  3. Check documentation: cat README.md"
    exit 0
else
    echo -e "${RED}❌ Some validations failed!${NC}"
    echo ""
    echo "Troubleshooting:"
    echo "  1. Check LocalStack: docker ps | grep localstack"
    echo "  2. Re-deploy: ./scripts/deploy_all.sh"
    echo "  3. Check logs: docker logs localstack"
    echo "  4. See DEPLOYMENT_GUIDE.md for detailed troubleshooting"
    exit 1
fi
