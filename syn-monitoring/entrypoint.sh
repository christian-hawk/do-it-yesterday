#!/bin/bash
set -e

echo "=== E2E Synthetic Monitoring ==="
echo "Started at: $(date -u '+%Y-%m-%d %H:%M:%S UTC')"

# Default USE_NGROK to true if not set
USE_NGROK="${USE_NGROK:-true}"
NGROK_PID=""

if [ "$USE_NGROK" = "true" ]; then
    # Authenticate ngrok (token from env var)
    if [ -z "$NGROK_AUTHTOKEN" ]; then
        echo "ERROR: NGROK_AUTHTOKEN not set"
        exit 1
    fi
    ngrok config add-authtoken "$NGROK_AUTHTOKEN"

    # Start ngrok in background
    echo "Starting ngrok on port 9999..."
    ngrok http 9999 --log=stdout &
    NGROK_PID=$!
    sleep 5

    # Capture public URL
    WEBHOOK_URL=$(curl -s http://localhost:4040/api/tunnels | jq -r '.tunnels[0].public_url')
    if [ -z "$WEBHOOK_URL" ] || [ "$WEBHOOK_URL" = "null" ]; then
        echo "ERROR: Failed to get ngrok URL"
        kill $NGROK_PID 2>/dev/null || true
        exit 1
    fi
    echo "Ngrok URL: $WEBHOOK_URL"
    export WEBHOOK_PUBLIC_URL="$WEBHOOK_URL"
else
    # Use provided WEBHOOK_PUBLIC_URL
    if [ -z "$WEBHOOK_PUBLIC_URL" ]; then
        echo "ERROR: WEBHOOK_PUBLIC_URL not set (required when USE_NGROK=false)"
        exit 1
    fi
    echo "Using provided WEBHOOK_PUBLIC_URL: $WEBHOOK_PUBLIC_URL"
fi

# Configure environment for tests
export PYTEST_HTTPSERVER_PORT=9999

# Upload test fixtures to S3
echo "Uploading test fixtures to S3..."
./tests/fixtures/upload_fixtures.sh

# Run tests
echo "Running e2e tests..."
pytest tests/e2e -v --tb=short 2>&1
EXIT_CODE=${PIPESTATUS[0]}

# Cleanup ngrok (only if it was started)
if [ -n "$NGROK_PID" ]; then
    kill $NGROK_PID 2>/dev/null || true
fi

# Result
echo ""
echo "=== Test Result ==="
if [ $EXIT_CODE -eq 0 ]; then
    echo "SUCCESS: All tests passed"
else
    echo "FAILED: Some tests failed (exit code: $EXIT_CODE)"

    # Send SNS notification if configured
    if [ -n "$SNS_TOPIC_ARN" ]; then
        echo "Sending failure notification to SNS..."
        aws sns publish \
            --topic-arn "$SNS_TOPIC_ARN" \
            --subject "E2E Tests Failed - tai-qc-pipeline" \
            --message "$(cat /tmp/pytest_output.txt | tail -100)" \
            --region "${AWS_REGION:-eu-central-1}"
    fi
fi

echo "Finished at: $(date -u '+%Y-%m-%d %H:%M:%S UTC')"
exit $EXIT_CODE
