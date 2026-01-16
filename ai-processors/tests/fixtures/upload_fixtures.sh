#!/bin/bash
# Upload test fixtures to S3 (LocalStack or real AWS)
set -e

# Accept .env file name as first parameter (default: .env)
ENV_FILE="${1:-.env}"

# Load .env file if it exists (using set -a to export all variables)
if [ -f "${ENV_FILE}" ]; then
    set -a
    source "${ENV_FILE}"
    set +a
fi

REGION="${AWS_REGION:-us-east-1}"
BUCKET="${BUCKET_NAME:-doc-pipe-poc-bucket}"
FIXTURES_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Build endpoint option (empty for real AWS, set for LocalStack)
if [ -n "$AWS_ENDPOINT_URL" ]; then
    ENDPOINT_OPT="--endpoint-url=$AWS_ENDPOINT_URL"
else
    ENDPOINT_OPT=""
fi

echo "📤 Uploading test fixtures to S3..."
echo "   Bucket: $BUCKET"

# Upload schemas
echo ""
echo "Uploading schemas..."
for schema in "$FIXTURES_DIR/schemas"/*.json; do
  if [ -f "$schema" ]; then
    filename=$(basename "$schema")
    aws $ENDPOINT_OPT --region "$REGION" s3 cp "$schema" "s3://$BUCKET/test-schemas/$filename"
    echo "  ✅ Uploaded $filename"
  fi
done

# Upload all documents from fixtures/pdfs to test-docs
echo ""
echo "Uploading test documents..."
for doc in "$FIXTURES_DIR/pdfs"/*; do
  if [ -f "$doc" ]; then
    filename=$(basename "$doc")
    aws $ENDPOINT_OPT --region "$REGION" s3 cp "$doc" "s3://$BUCKET/test-docs/$filename"
    echo "  ✅ Uploaded $filename"
  fi
done

# Upload markdown as OCR JSON results
echo ""
echo "Uploading markdown OCR results..."
python3 -c "import json; data=open('$FIXTURES_DIR/markdown/receipt.md').read(); print(json.dumps({'data': data}))" | \
  aws $ENDPOINT_OPT --region "$REGION" s3 cp - "s3://$BUCKET/ocr-results/test-001/raw.json"
echo "  ✅ Uploaded receipt.md as OCR JSON"

echo ""
echo "📋 Listing test documents:"
aws $ENDPOINT_OPT --region "$REGION" s3 ls "s3://$BUCKET/test-docs/"

echo ""
echo "📋 Listing test schemas:"
aws $ENDPOINT_OPT --region "$REGION" s3 ls "s3://$BUCKET/test-schemas/"

echo ""
echo "✅ All fixtures uploaded successfully!"
