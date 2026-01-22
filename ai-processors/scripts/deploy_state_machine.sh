#!/bin/bash
set -e

# Deploy Step Functions State Machine to LocalStack
# Usage: ./deploy_state_machine.sh [env_file] [state_machine_name]
#   env_file: Optional .env file to use (default: .env)
#   state_machine_name: Optional state machine name (default: ocr-llm-pipeline)
#     Valid options: ocr-llm-pipeline, consolidation-pipeline

# Accept .env file name as first parameter (default: .env)
ENV_FILE="${1:-.env}"

# Accept state machine name as second parameter (default: ocr-llm-pipeline)
STATE_MACHINE_NAME="${2:-ocr-llm-pipeline}"

# Load .env file if it exists (using set -a to export all variables)
if [ -f "${ENV_FILE}" ]; then
    set -a
    source "${ENV_FILE}"
    set +a
fi

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Map state machine name to definition file
case "$STATE_MACHINE_NAME" in
    "ocr-llm-pipeline")
        DEFINITION_FILE="src/step_functions/definitions/ocr_llm_pipeline.asl.json"
        ;;
    "consolidation-pipeline")
        DEFINITION_FILE="src/step_functions/definitions/consolidation_pipeline.asl.json"
        ;;
    *)
        echo -e "${RED}Unknown state machine: $STATE_MACHINE_NAME${NC}"
        echo "Valid options: ocr-llm-pipeline, consolidation-pipeline"
        exit 1
        ;;
esac

ENDPOINT_URL="http://localhost:4566"
REGION="${AWS_REGION:-eu-central-1}"
ROLE_ARN="arn:aws:iam::000000000000:role/step-functions-role"

echo "================================================"
echo "Step Functions State Machine Deployment"
echo "================================================"
echo ""

# Step 1: Validate ASL JSON syntax
echo "1. Validating ASL JSON syntax..."
if aws stepfunctions validate-state-machine-definition \
  --definition file://${DEFINITION_FILE} > /dev/null 2>&1; then
  echo -e "${GREEN}✓ ASL validation successful${NC}"
else
  echo -e "${RED}✗ ASL validation failed${NC}"
  echo "Please check your state machine definition for syntax errors."
  exit 1
fi

echo ""

# Step 2: Create or update state machine in LocalStack
echo "2. Deploying state machine to LocalStack..."

# Try to create the state machine
if STATE_MACHINE_ARN=$(aws --endpoint-url=${ENDPOINT_URL} --region ${REGION} stepfunctions create-state-machine \
  --name ${STATE_MACHINE_NAME} \
  --definition file://${DEFINITION_FILE} \
  --role-arn ${ROLE_ARN} \
  --query 'stateMachineArn' \
  --output text); then
  echo -e "${GREEN}✓ State machine created successfully${NC}"
else
  # If creation fails (already exists), try to update it
  echo "State machine already exists, updating..."

  # Get the ARN of the existing state machine
  STATE_MACHINE_ARN=$(aws --endpoint-url=${ENDPOINT_URL} --region ${REGION} stepfunctions list-state-machines \
    --query "stateMachines[?name=='${STATE_MACHINE_NAME}'].stateMachineArn" \
    --output text)

  # Update the state machine definition
  aws --endpoint-url=${ENDPOINT_URL} --region ${REGION} stepfunctions update-state-machine \
    --state-machine-arn ${STATE_MACHINE_ARN} \
    --definition file://${DEFINITION_FILE} > /dev/null

  echo -e "${GREEN}✓ State machine updated successfully${NC}"
fi

echo ""
echo "================================================"
echo -e "${GREEN}Deployment Complete!${NC}"
echo "================================================"
echo ""
echo "State Machine: ${STATE_MACHINE_NAME}"
echo "Definition: ${DEFINITION_FILE}"
echo "ARN: ${STATE_MACHINE_ARN}"
echo ""
