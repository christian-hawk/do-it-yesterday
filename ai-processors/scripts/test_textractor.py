#!/usr/bin/env python3
"""Test Textractor library like the lambda does."""

import sys
import os

# Load env vars (skip AWS_ENDPOINT_URL for real AWS)
with open('.env') as f:
    for line in f:
        line = line.strip()
        if line and not line.startswith('#') and '=' in line:
            key, value = line.split('=', 1)
            if key != 'AWS_ENDPOINT_URL':  # Skip LocalStack endpoint
                os.environ[key] = value

from textractor import Textractor
from textractor.data.constants import TextractFeatures

BUCKET = "qc-ocr-poc"
REGION = "us-east-1"

if len(sys.argv) < 2:
    print("Usage: python test_textractor.py <s3-key>")
    sys.exit(1)

key = sys.argv[1]
file_source = f"s3://{BUCKET}/{key}"

print(f"Testing Textractor with:")
print(f"  file_source: {file_source}")
print(f"  region: {REGION}")
print()

try:
    extractor = Textractor(region_name=REGION)

    print("Starting document analysis...")
    document = extractor.start_document_analysis(
        file_source=file_source,
        save_image=False,
        features=[TextractFeatures.TABLES, TextractFeatures.FORMS]
    )

    print(f"✓ SUCCESS!")
    print(f"Pages: {len(document.pages)}")

except Exception as e:
    print(f"✗ ERROR: {type(e).__name__}")
    print(f"{str(e)}")
    import traceback
    traceback.print_exc()
    sys.exit(1)
