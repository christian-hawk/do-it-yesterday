#!/bin/bash
set -e

# Master deployment script for AI Processors Pipelines
# Orchestrates all deployment steps for LocalStack
# Deploys both Extraction (OCR+LLM) and Consolidation pipelines
# Usage: ./deploy_all.sh [env_file]
#   env_file: Optional .env file to use (default: .env)

# Accept .env file name as first parameter (default: .env)
ENV_FILE="${1:-.env}"

# Load .env file and export all variables (using set -a to export all variables)
if [ -f "${ENV_FILE}" ]; then
    set -a
    source "${ENV_FILE}"
    set +a
fi

ENDPOINT_URL="http://localhost:4566"
REGION="${AWS_REGION:-eu-central-1}"
ACCOUNT_ID="000000000000"

GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${BLUE}================================${NC}"
echo -e "${BLUE}AI Processors Pipeline Deployment${NC}"
echo -e "${BLUE}================================${NC}"
echo ""

# Step 1: Check LocalStack is running
echo -e "${BLUE}[1/5] Checking LocalStack...${NC}"
if ! curl -s "${ENDPOINT_URL}/_localstack/health" > /dev/null; then
    echo -e "${YELLOW}Warning: LocalStack may not be running${NC}"
    echo "Start LocalStack with: docker-compose up -d localstack"
    exit 1
fi
echo -e "${GREEN}✓ LocalStack is running${NC}"
echo ""

# Step 2: Setup LocalStack resources (S3, DynamoDB)
echo -e "${BLUE}[2/5] Setting up LocalStack resources...${NC}"
./scripts/setup_localstack.sh "${ENV_FILE}"
echo ""

# Step 3: Deploy IAM roles
echo -e "${BLUE}[3/5] Deploying IAM roles...${NC}"
./scripts/deploy_iam_roles.sh "${ENV_FILE}"
echo ""

# Step 4: Deploy State Machines (Extraction + Consolidation)
echo -e "${BLUE}[4/6] Deploying Step Functions State Machines...${NC}"

# Deploy Extraction Pipeline (OCR + LLM)
EXTRACTION_STATE_MACHINE_ARN=$(./scripts/deploy_state_machine.sh "${ENV_FILE}" "ocr-llm-pipeline" | grep -o 'arn:aws:states:[^ ]*' | head -1)
export EXTRACTION_STATE_MACHINE_ARN
echo -e "${GREEN}✓ Extraction Pipeline ARN: ${EXTRACTION_STATE_MACHINE_ARN}${NC}"

# Deploy Consolidation Pipeline
CONSOLIDATION_STATE_MACHINE_ARN=$(./scripts/deploy_state_machine.sh "${ENV_FILE}" "consolidation-pipeline" | grep -o 'arn:aws:states:[^ ]*' | head -1)
export CONSOLIDATION_STATE_MACHINE_ARN
echo -e "${GREEN}✓ Consolidation Pipeline ARN: ${CONSOLIDATION_STATE_MACHINE_ARN}${NC}"
echo ""

# Step 5: Deploy Lambda Layers
echo -e "${BLUE}[5/6] Deploying Lambda Layers...${NC}"
TEXTRACTOR_LAYER_ARN=$(./scripts/deploy_textractor_layer.sh "${ENV_FILE}" | tail -1)
export TEXTRACTOR_LAYER_ARN
echo -e "${GREEN}✓ Textractor Layer ARN: ${TEXTRACTOR_LAYER_ARN}${NC}"
echo ""

# Step 6: Deploy Lambda functions (includes Lambda Function URL creation)
echo -e "${BLUE}[6/6] Deploying Lambda functions...${NC}"
./scripts/deploy_lambdas.sh "${ENV_FILE}"
echo ""

# Note: API Gateway deployment is optional - Lambda Function URL is created automatically
# Uncomment the following lines if you need API Gateway instead of Lambda Function URL:
# echo -e "${BLUE}[6/6] Deploying API Gateway...${NC}"
# ./scripts/deploy_api_gateway.sh
# echo ""

# Summary
echo -e "${GREEN}================================${NC}"
echo -e "${GREEN}Deployment Complete!${NC}"
echo -e "${GREEN}================================${NC}"
echo ""
echo "State Machine ARNs:"
echo "  Extraction:    ${EXTRACTION_STATE_MACHINE_ARN}"
echo "  Consolidation: ${CONSOLIDATION_STATE_MACHINE_ARN}"
echo ""
echo "Lambda Function URL:"
echo "  Run: aws --endpoint-url=${ENDPOINT_URL} lambda get-function-url-config --function-name api-handler --query 'FunctionUrl' --output text"
echo ""
echo "Note: API Gateway deployment is optional (commented out by default)"
echo "      Uncomment lines 55-57 in this script if you need API Gateway"
