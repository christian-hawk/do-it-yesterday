#!/bin/bash
set -e

# Deploy all Lambda functions to LocalStack
# Requires: EXTRACTION_STATE_MACHINE_ARN and CONSOLIDATION_STATE_MACHINE_ARN environment variables

# Accept .env file name as first parameter (default: .env)
ENV_FILE="${1:-.env}"

# Load .env file if it exists (using set -a to export all variables)
if [ -f "${ENV_FILE}" ]; then
    echo "Loading environment variables from ${ENV_FILE} file..."
    set -a
    source "${ENV_FILE}"
    set +a
    echo "✓ Environment variables loaded"
else
    echo "No ${ENV_FILE} file found, using system environment variables"
fi

ENDPOINT_URL="http://localhost:4566"
REGION="${AWS_REGION:-eu-central-1}"
ACCOUNT_ID="000000000000"
RUNTIME="python3.13"
HANDLER="src.lambdas.LAMBDA_NAME.handler.lambda_handler"
ROLE_ARN="arn:aws:iam::${ACCOUNT_ID}:role/lambda-execution-role"

TABLE_NAME="${JOBS_TABLE_NAME:-JobsTable}"
BUCKET_NAME="${BUCKET_NAME:-master-product-database}"
# Note: Don't set AWS_ENDPOINT_URL - LocalStack will automatically configure it for Lambda execution
BASE_ENV="JOBS_TABLE_NAME=${TABLE_NAME},BUCKET_NAME=${BUCKET_NAME},AWS_REGION=${REGION},LOG_LEVEL=DEBUG,IS_LOCAL_DEV=${IS_LOCAL_DEV:-false}"

# Add SSL verification environment variables if set (for testing with mock APIs)
if [ -n "${PYTHONHTTPSVERIFY}" ]; then
    BASE_ENV="${BASE_ENV},PYTHONHTTPSVERIFY=${PYTHONHTTPSVERIFY}"
fi
if [ -n "${REQUESTS_CA_BUNDLE}" ]; then
    BASE_ENV="${BASE_ENV},REQUESTS_CA_BUNDLE=${REQUESTS_CA_BUNDLE}"
fi
# Add HTTPS_PROXY for mitmproxy if set (for testing with mock APIs)
if [ -n "${HTTPS_PROXY}" ]; then
    BASE_ENV="${BASE_ENV},HTTPS_PROXY=${HTTPS_PROXY}"
fi
if [ -n "${HTTP_PROXY}" ]; then
    BASE_ENV="${BASE_ENV},HTTP_PROXY=${HTTP_PROXY}"
fi

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

[ -z "$EXTRACTION_STATE_MACHINE_ARN" ] && echo -e "${YELLOW}Warning: EXTRACTION_STATE_MACHINE_ARN not set${NC}"
[ -z "$CONSOLIDATION_STATE_MACHINE_ARN" ] && echo -e "${YELLOW}Warning: CONSOLIDATION_STATE_MACHINE_ARN not set${NC}"

deploy_lambda() {
    local function_name="$1"
    local zip_name="$2"
    local timeout="$3"
    local memory="${4:-128}"
    local extra_env="${5:-}"
    local layer_arns="${6:-}"

    local zip_file="dist/${zip_name}.zip"
    local handler="${HANDLER/LAMBDA_NAME/${zip_name}}"
    local env_vars="$BASE_ENV"
    [ -n "$extra_env" ] && env_vars="${env_vars},${extra_env}"

    echo "Deploying ${function_name}..."
    echo "  Zip: ${zip_file}"
    echo "  Handler: ${handler}"
    echo "  Timeout: ${timeout}s, Memory: ${memory}MB"
    [ -n "$layer_arns" ] && echo "  Layers: ${layer_arns}"

    if aws --endpoint-url="$ENDPOINT_URL" lambda get-function --function-name "$function_name" &>/dev/null; then
        echo "  Updating existing function..."
        aws --endpoint-url="$ENDPOINT_URL" lambda update-function-code \
            --function-name "$function_name" \
            --zip-file "fileb://${zip_file}" > /dev/null

        # Update configuration with optional layers
        local update_args=()
        [ -n "$layer_arns" ] && update_args+=(--layers "$layer_arns")

        aws --endpoint-url="$ENDPOINT_URL" lambda update-function-configuration \
            --function-name "$function_name" \
            --handler "$handler" \
            --timeout "$timeout" \
            --memory-size "$memory" \
            --environment Variables="{${env_vars}}" \
            "${update_args[@]}" > /dev/null
    else
        echo "  Creating new function..."
        local create_args=()
        [ -n "$layer_arns" ] && create_args+=(--layers "$layer_arns")

        aws --endpoint-url="$ENDPOINT_URL" lambda create-function \
            --function-name "$function_name" \
            --runtime "$RUNTIME" \
            --role "$ROLE_ARN" \
            --handler "$handler" \
            --zip-file "fileb://${zip_file}" \
            --timeout "$timeout" \
            --memory-size "$memory" \
            --environment Variables="{${env_vars}}" \
            "${create_args[@]}" > /dev/null
    fi

    echo -e "${GREEN}✓ ${function_name} deployed successfully${NC}"
}

echo "=========================================="
echo "Packaging Lambda functions (parallel)..."
echo "=========================================="

# Package all lambdas in parallel
PIDS=()
./scripts/package_lambda.sh api_handler & PIDS+=($!)
./scripts/package_lambda.sh file_type_detection_task & PIDS+=($!)
./scripts/package_lambda.sh doc_type_validation_task & PIDS+=($!)
./scripts/package_lambda.sh xls_to_markdown_task & PIDS+=($!)
./scripts/package_lambda.sh ocr_task & PIDS+=($!)
./scripts/package_lambda.sh llm_task & PIDS+=($!)
./scripts/package_lambda.sh llm_validation_task & PIDS+=($!)
./scripts/package_lambda.sh persistence_task & PIDS+=($!)
./scripts/package_lambda.sh webhook_task & PIDS+=($!)

# Wait for all packaging jobs and check for failures
FAILED=0
for pid in "${PIDS[@]}"; do
    if ! wait "$pid"; then
        FAILED=1
    fi
done
if [ "$FAILED" -eq 1 ]; then
    echo -e "\033[0;31mError: One or more Lambda packages failed to build${NC}"
    exit 1
fi
echo -e "${GREEN}✓ All Lambda packages created${NC}"
echo ""

echo "=========================================="
echo "Deploying Lambda functions to LocalStack (parallel)"
echo "Endpoint: ${ENDPOINT_URL}"
echo "=========================================="

# Verify Textractor Layer ARN is set (required for doc-type-validation and ocr tasks)
if [ -z "${TEXTRACTOR_LAYER_ARN}" ]; then
    echo -e "\033[0;31mError: TEXTRACTOR_LAYER_ARN is required but not set${NC}"
    echo "Deploy the layer first with: ./scripts/deploy_textractor_layer.sh"
    exit 1
fi

# Pre-compute all environment variables before parallel deployment
API_HANDLER_EXTRA_ENV="EXTRACTION_STATE_MACHINE_ARN=${EXTRACTION_STATE_MACHINE_ARN:-arn:aws:states:${REGION}:000000000000:stateMachine:ocr-llm-pipeline},CONSOLIDATION_STATE_MACHINE_ARN=${CONSOLIDATION_STATE_MACHINE_ARN:-arn:aws:states:${REGION}:000000000000:stateMachine:consolidation-pipeline}"
[ -n "${REQUIRE_HTTPS_CALLBACK}" ] && API_HANDLER_EXTRA_ENV="${API_HANDLER_EXTRA_ENV},REQUIRE_HTTPS_CALLBACK=${REQUIRE_HTTPS_CALLBACK}"

# Setup Textract environment variables (compute once, reuse for both tasks)
TEXTRACT_EXTRA_ENV="IS_LOCAL_DEV=${IS_LOCAL_DEV:-true},AWS_REGION=${AWS_REGION:-eu-central-1}"
if [ "${IS_LOCAL_DEV}" = "true" ]; then
    TEXTRACT_EXTRA_ENV="${TEXTRACT_EXTRA_ENV},AWS_BRIDGE_BUCKET=${AWS_BRIDGE_BUCKET:-qc-ocr-poc}"

    # Use real AWS credentials from .env file first, then fall back to AWS profile
    if [ -n "${REAL_AWS_ACCESS_KEY_ID}" ] && [ -n "${REAL_AWS_SECRET_ACCESS_KEY}" ]; then
        TEXTRACT_EXTRA_ENV="${TEXTRACT_EXTRA_ENV},REAL_AWS_ACCESS_KEY_ID=${REAL_AWS_ACCESS_KEY_ID}"
        TEXTRACT_EXTRA_ENV="${TEXTRACT_EXTRA_ENV},REAL_AWS_SECRET_ACCESS_KEY=${REAL_AWS_SECRET_ACCESS_KEY}"
        echo -e "${YELLOW}Using real AWS Textract with bridge bucket: ${AWS_BRIDGE_BUCKET:-qc-ocr-poc} (credentials from .env)${NC}"
    else
        # Fall back to AWS profile
        PROFILE_AWS_ACCESS_KEY_ID=$(aws configure get aws_access_key_id --profile default 2>/dev/null || echo "")
        PROFILE_AWS_SECRET_ACCESS_KEY=$(aws configure get aws_secret_access_key --profile default 2>/dev/null || echo "")

        if [ -n "${PROFILE_AWS_ACCESS_KEY_ID}" ]; then
            TEXTRACT_EXTRA_ENV="${TEXTRACT_EXTRA_ENV},REAL_AWS_ACCESS_KEY_ID=${PROFILE_AWS_ACCESS_KEY_ID}"
            TEXTRACT_EXTRA_ENV="${TEXTRACT_EXTRA_ENV},REAL_AWS_SECRET_ACCESS_KEY=${PROFILE_AWS_SECRET_ACCESS_KEY}"
            echo -e "${YELLOW}Using real AWS Textract with bridge bucket: ${AWS_BRIDGE_BUCKET:-qc-ocr-poc} (credentials from AWS profile)${NC}"
        else
            echo -e "${YELLOW}Warning: No AWS credentials found. Textract calls may fail.${NC}"
        fi
    fi
else
    echo "Using LocalStack Textract"
fi

# Build LLM task env vars with optional overrides
LLM_EXTRA_ENV="GEMINI_API_KEY=${GEMINI_API_KEY:-your-api-key-here},AWS_REGION=${AWS_REGION:-eu-central-1}"
[ -n "${GEMINI_API_URL}" ] && LLM_EXTRA_ENV="${LLM_EXTRA_ENV},GEMINI_API_URL=${GEMINI_API_URL}"
[ -n "${GEMINI_SSL_VERIFY}" ] && LLM_EXTRA_ENV="${LLM_EXTRA_ENV},GEMINI_SSL_VERIFY=${GEMINI_SSL_VERIFY}"

# Deploy all lambdas in parallel
DEPLOY_PIDS=()
deploy_lambda "api-handler" "api_handler" 60 128 "${API_HANDLER_EXTRA_ENV}" & DEPLOY_PIDS+=($!)
deploy_lambda "file-type-detection-task" "file_type_detection_task" 60 256 & DEPLOY_PIDS+=($!)
deploy_lambda "xls-to-markdown-task" "xls_to_markdown_task" 120 1024 "" "${TEXTRACTOR_LAYER_ARN}" & DEPLOY_PIDS+=($!)
deploy_lambda "doc-type-validation-task" "doc_type_validation_task" 60 1024 "${TEXTRACT_EXTRA_ENV}" "${TEXTRACTOR_LAYER_ARN}" & DEPLOY_PIDS+=($!)
deploy_lambda "ocr-task" "ocr_task" 300 512 "${TEXTRACT_EXTRA_ENV}" "${TEXTRACTOR_LAYER_ARN}" & DEPLOY_PIDS+=($!)
deploy_lambda "llm-task" "llm_task" 720 512 "${LLM_EXTRA_ENV}" & DEPLOY_PIDS+=($!)
deploy_lambda "llm-validation-task" "llm_validation_task" 300 512 & DEPLOY_PIDS+=($!)
deploy_lambda "persistence-task" "persistence_task" 120 & DEPLOY_PIDS+=($!)
deploy_lambda "webhook-task" "webhook_task" 60 256 & DEPLOY_PIDS+=($!)

# Wait for all deployments and check for failures
DEPLOY_FAILED=0
for pid in "${DEPLOY_PIDS[@]}"; do
    if ! wait "$pid"; then
        DEPLOY_FAILED=1
    fi
done
if [ "$DEPLOY_FAILED" -eq 1 ]; then
    echo -e "\033[0;31mError: One or more Lambda deployments failed${NC}"
    exit 1
fi
echo -e "${GREEN}✓ All Lambda functions deployed${NC}"
echo ""

# Create Lambda Function URL for api-handler (must be done after deployment)
echo "Creating Lambda Function URL for api-handler..."
if aws --endpoint-url="$ENDPOINT_URL" lambda get-function-url-config --function-name api-handler &>/dev/null; then
    echo -e "${YELLOW}✓ Lambda Function URL already exists${NC}"
    FUNCTION_URL=$(aws --endpoint-url="$ENDPOINT_URL" lambda get-function-url-config --function-name api-handler --query 'FunctionUrl' --output text)
else
    FUNCTION_URL=$(aws --endpoint-url="$ENDPOINT_URL" lambda create-function-url-config \
        --function-name api-handler \
        --auth-type NONE \
        --cors '{"AllowOrigins":["*"],"AllowMethods":["*"],"AllowHeaders":["*"]}' \
        --query 'FunctionUrl' --output text)
    echo -e "${GREEN}✓ Lambda Function URL created${NC}"
fi
echo "  Function URL: ${FUNCTION_URL}"

echo ""
echo "=========================================="
echo -e "${GREEN}All Lambda functions deployed successfully!${NC}"
echo "=========================================="
