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

PYTHON_VERSION="${PYTHON_VERSION:-3.13}"
LAYER_NAME="textractor-pandas-layer"
BUILD_DIR="dist/layers/${LAYER_NAME}"
LAYER_ZIP="dist/layers/${LAYER_NAME}.zip"

GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${BLUE}================================${NC}"
echo -e "${BLUE}Building Textractor Lambda Layer${NC}"
echo -e "${BLUE}Python Version: ${PYTHON_VERSION}${NC}"
echo -e "${BLUE}================================${NC}"
echo ""

# Create dist/layers directory
mkdir -p "dist/layers"

# Clean previous build
rm -rf "${BUILD_DIR}" "${LAYER_ZIP}" 2>/dev/null || true

echo -e "${BLUE}Building layer with Docker...${NC}"
echo "This may take 5-10 minutes on first build..."
echo ""

# Get current user ID and group ID for proper permissions
DOCKER_UID="$(id -u)"
DOCKER_GID="$(id -g)"

# Use /tmp for Docker builds (Docker Desktop file sharing issue with /Volumes)
TMP_LAYERS="/tmp/textractor-layer-$$"
mkdir -p "$TMP_LAYERS"

# Use SAM build image for Linux compatibility
docker run --rm --platform linux/amd64 \
    -u "${DOCKER_UID}:${DOCKER_GID}" \
    -v "$TMP_LAYERS":/tmp/layers \
    public.ecr.aws/sam/build-python${PYTHON_VERSION}:latest \
    bash -c "
        set -e
        echo 'Creating layer directory structure...'
        mkdir -p /tmp/layer/python/lib/python${PYTHON_VERSION}/site-packages

        echo 'Installing amazon-textract-textractor[pandas] with pinned dependencies...'
        pip install -q \
            amazon-textract-textractor==1.9.2 \
            amazon-textract-caller==0.2.4 \
            amazon-textract-response-parser==1.0.3 \
            editdistance==0.8.1 \
            jmespath==1.0.1 \
            marshmallow==3.26.2 \
            numpy==2.4.1 \
            packaging==26.0 \
            pandas==3.0.0 \
            pillow==12.1.0 \
            python-dateutil==2.9.0.post0 \
            six==1.17.0 \
            tabulate==0.9.0 \
            urllib3==2.6.3 \
            xlsxwriter==3.2.9 \
            -t /tmp/layer/python/lib/python${PYTHON_VERSION}/site-packages \
            --upgrade

        echo 'Removing AWS SDK (already in Lambda runtime)...'
        rm -rf /tmp/layer/python/lib/python${PYTHON_VERSION}/site-packages/boto3* \
               /tmp/layer/python/lib/python${PYTHON_VERSION}/site-packages/botocore* \
               /tmp/layer/python/lib/python${PYTHON_VERSION}/site-packages/s3transfer* \
               2>/dev/null || true

        echo 'Cleaning up unnecessary files...'
        find /tmp/layer -type d -name '__pycache__' -exec rm -rf {} + 2>/dev/null || true
        find /tmp/layer -type d -name '*.dist-info' -exec rm -rf {} + 2>/dev/null || true
        find /tmp/layer -type d -name 'tests' -exec rm -rf {} + 2>/dev/null || true
        find /tmp/layer -type f -name '*.pyc' -delete 2>/dev/null || true
        find /tmp/layer -type f -name '*.pyo' -delete 2>/dev/null || true

        echo 'Creating zip package...'
        cd /tmp/layer
        zip -qr /tmp/layers/${LAYER_NAME}.zip python

        echo 'Layer build complete!'
    "

# Copy from /tmp back to dist/layers
echo "Copying layer to dist/layers..."
mkdir -p "dist/layers"
cp "$TMP_LAYERS/${LAYER_NAME}.zip" "${LAYER_ZIP}"
rm -rf "$TMP_LAYERS"

if [ ! -f "${LAYER_ZIP}" ]; then
    echo "Error: Layer zip file not created"
    exit 1
fi

echo ""
echo -e "${GREEN}================================${NC}"
echo -e "${GREEN}Layer Build Complete!${NC}"
echo -e "${GREEN}================================${NC}"
echo ""
echo "Layer file: ${LAYER_ZIP}"
echo "Layer size: $(du -h ${LAYER_ZIP} | cut -f1)"
echo ""

# Check size limits
LAYER_SIZE_BYTES=$(stat -f%z "${LAYER_ZIP}" 2>/dev/null || stat -c%s "${LAYER_ZIP}" 2>/dev/null)
LAYER_SIZE_MB=$((LAYER_SIZE_BYTES / 1024 / 1024))

if [ ${LAYER_SIZE_MB} -gt 50 ]; then
    echo -e "${YELLOW}Warning: Layer size (${LAYER_SIZE_MB}MB) exceeds 50MB direct upload limit${NC}"
    echo "You may need to upload via S3 for production deployments"
else
    echo -e "${GREEN}✓ Layer size (${LAYER_SIZE_MB}MB) is within 50MB limit${NC}"
fi

echo ""
echo "Next step: Deploy layer with ./scripts/deploy_textractor_layer.sh"
