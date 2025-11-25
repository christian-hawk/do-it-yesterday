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

ENDPOINT_URL="${AWS_ENDPOINT_URL:-http://localhost:4566}"
PYTHON_VERSION="${PYTHON_VERSION:-3.13}"
LAYER_NAME="textractor-pandas-layer"
LAYER_ZIP="dist/layers/${LAYER_NAME}.zip"

GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${BLUE}================================${NC}"
echo -e "${BLUE}Deploying Textractor Lambda Layer${NC}"
echo -e "${BLUE}================================${NC}"
echo ""

# Check if layer zip exists, if not build it
if [ ! -f "${LAYER_ZIP}" ]; then
    echo -e "${YELLOW}Layer zip not found, building it first...${NC}"
    ./scripts/build_textractor_layer.sh "${ENV_FILE}"
    echo ""
fi

echo -e "${BLUE}Deploying layer to LocalStack...${NC}"
echo "Endpoint: ${ENDPOINT_URL}"
echo "Layer: ${LAYER_NAME}"
echo ""

# Deploy to LocalStack
LAYER_ARN=$(aws --endpoint-url="${ENDPOINT_URL}" lambda publish-layer-version \
    --layer-name "${LAYER_NAME}" \
    --compatible-runtimes python${PYTHON_VERSION} \
    --zip-file "fileb://${LAYER_ZIP}" \
    --query 'LayerVersionArn' --output text)

if [ -z "${LAYER_ARN}" ]; then
    echo "Error: Failed to deploy layer"
    exit 1
fi

echo ""
echo -e "${GREEN}================================${NC}"
echo -e "${GREEN}Layer Deployed Successfully!${NC}"
echo -e "${GREEN}================================${NC}"
echo ""
echo "Layer ARN: ${LAYER_ARN}"
echo ""
echo "Next step: Attach layer to Lambda functions with deploy_lambdas.sh"
echo ""

# Output just the ARN for scripting (last line)
echo "${LAYER_ARN}"
