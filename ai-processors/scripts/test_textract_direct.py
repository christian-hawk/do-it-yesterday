#!/usr/bin/env python3
"""Test Textract directly with AWS bucket."""

import boto3
import sys

# Configuration
BUCKET = "qc-ocr-poc"
REGION = "us-east-1"

if len(sys.argv) < 2:
    print("Usage: python test_textract_direct.py <s3-key>")
    print("Example: python test_textract_direct.py bridge/b606a8669f4b4078ab414ee7d2eddc6e/documents/test.pdf")
    sys.exit(1)

key = sys.argv[1]

print(f"Testing Textract with:")
print(f"  Bucket: {BUCKET}")
print(f"  Key: {key}")
print(f"  Region: {REGION}")
print()

# Initialize Textract client
textract = boto3.client('textract', region_name=REGION)

try:
    # Start document analysis
    response = textract.start_document_analysis(
        DocumentLocation={
            'S3Object': {
                'Bucket': BUCKET,
                'Name': key
            }
        },
        FeatureTypes=['TABLES', 'FORMS']
    )

    print(f"✓ SUCCESS! Job started.")
    print(f"Job ID: {response['JobId']}")

except Exception as e:
    print(f"✗ ERROR: {type(e).__name__}")
    print(f"{str(e)}")
    sys.exit(1)
