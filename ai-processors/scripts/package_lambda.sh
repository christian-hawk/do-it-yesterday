#!/bin/bash
set -ex


# Lambda packaging script
# Usage: ./scripts/package_lambda.sh <lambda_name> [--no-zip]
# Example: ./scripts/package_lambda.sh api_handler
# Example: ./scripts/package_lambda.sh api_handler --no-zip


if [ -z "$1" ]; then
    echo "Error: Lambda name required"
    echo "Usage: ./scripts/package_lambda.sh <lambda_name> [--no-zip]"
    echo "Example: ./scripts/package_lambda.sh api_handler"
    echo "Example: ./scripts/package_lambda.sh api_handler --no-zip"
    exit 1
fi

LAMBDA_NAME=$1
NO_ZIP=false
if [ "$2" == "--no-zip" ]; then
    NO_ZIP=true
fi
LAMBDA_DIR="src/lambdas/${LAMBDA_NAME}"
DIST_DIR="dist"
PACKAGE_DIR="${DIST_DIR}/${LAMBDA_NAME}_package"
ZIP_FILE="${DIST_DIR}/${LAMBDA_NAME}.zip"

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}Packaging Lambda: ${LAMBDA_NAME}${NC}"

# Check if Lambda directory exists
if [ ! -d "$LAMBDA_DIR" ]; then
    echo "Error: Lambda directory not found: $LAMBDA_DIR"
    exit 1
fi

# Create dist directory
mkdir -p "$DIST_DIR"

# Clean previous package
rm -rf "$PACKAGE_DIR"
rm -f "$ZIP_FILE"

# Create package directory
mkdir -p "$PACKAGE_DIR"

# Copy Lambda code maintaining package structure
echo "Copying Lambda code..."
mkdir -p "${PACKAGE_DIR}/src/lambdas/${LAMBDA_NAME}"
rsync -a --exclude='__pycache__' --exclude='requirements.txt' "${LAMBDA_DIR}/" "${PACKAGE_DIR}/src/lambdas/${LAMBDA_NAME}/"

# Copy shared modules (models, services, utils)
echo "Copying shared modules..."
mkdir -p "${PACKAGE_DIR}/src/shared"
cp -r src/shared/models "${PACKAGE_DIR}/src/shared/"
cp -r src/shared/services "${PACKAGE_DIR}/src/shared/"
cp -r src/shared/utils "${PACKAGE_DIR}/src/shared/"

# Create __init__.py files to make packages importable
touch "${PACKAGE_DIR}/src/__init__.py"
touch "${PACKAGE_DIR}/src/shared/__init__.py"
touch "${PACKAGE_DIR}/src/lambdas/__init__.py"

# Install dependencies if requirements.txt exists
if [ -f "${LAMBDA_DIR}/requirements.txt" ]; then
    echo "Installing dependencies (using Docker for Linux compatibility)..."

    DOCKER_UID="$(id -u)"
    DOCKER_GID="$(id -g)"

    # Use /tmp for Docker builds (Docker Desktop file sharing issue with /Volumes)
    TMP_PKG="/tmp/lambda-pkg-$$"
    mkdir -p "$TMP_PKG"
    cp "${LAMBDA_DIR}/requirements.txt" "$TMP_PKG/"

    # Use SAM build image (has build tools for compiling C extensions like editdistance)
    docker run --rm --platform linux/amd64 \
        -u "$DOCKER_UID:$DOCKER_GID" \
        -v "$TMP_PKG/requirements.txt":/tmp/requirements.txt \
        -v "$TMP_PKG":/tmp/package \
        public.ecr.aws/sam/build-python3.13:latest \
        pip install -r /tmp/requirements.txt -t /tmp/package --upgrade --no-cache-dir

    # Copy packages from /tmp to package directory
    echo "Copying packages to package directory..."
    rsync -a --exclude='requirements.txt' "$TMP_PKG/" "$PACKAGE_DIR/"

    # Fix all permissions for Lambda execution
    echo "Fixing file permissions for Lambda..."
    find "$PACKAGE_DIR" -type f -exec chmod 644 {} \;
    find "$PACKAGE_DIR" -type d -exec chmod 755 {} \;

    # Remove pydantic Cython compiled files - they conflict with pure Python versions
    echo "Removing pydantic Cython compiled files..."
    find "$PACKAGE_DIR/pydantic" -name "*.so" -type f -delete 2>/dev/null || true

    # Compiled extensions need execute permission
    find "$PACKAGE_DIR" -name "*.so" -exec chmod 755 {} \;

    rm -rf "$TMP_PKG"

    # Remove boto3/botocore (already in Lambda runtime)
    echo "Removing AWS SDK (already in Lambda runtime)..."
    rm -rf "$PACKAGE_DIR"/boto3* "$PACKAGE_DIR"/botocore* "$PACKAGE_DIR"/s3transfer* 2>/dev/null || true

    # Remove large unnecessary packages for LLM task
    echo "Removing unnecessary packages..."
    rm -rf "$PACKAGE_DIR"/grpc* "$PACKAGE_DIR"/googleapiclient 2>/dev/null || true
fi


# Create zip file unless --no-zip flag is set
if [ "$NO_ZIP" = false ]; then
    echo "Creating zip package..."
    cd "$PACKAGE_DIR"
    zip -q -r "../${LAMBDA_NAME}.zip" .
    cd - > /dev/null
    echo -e "${GREEN}✓ Package created: ${ZIP_FILE}${NC}"
    echo "  Size: $(du -h ${ZIP_FILE} | cut -f1)"
    # Clean up package directory
    rm -rf "$PACKAGE_DIR"

else
    echo -e "${GREEN}✓ Package directory created: ${PACKAGE_DIR}${NC}"
fi

