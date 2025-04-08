#!/bin/bash
set -e

APP_NAME=${API_NAME:-World}
HOST=${API_HOST:-0.0.0.0}
PORT=${API_PORT:-8000}

echo "Starting app: $APP_NAME on $HOST:$PORT"
exec uvicorn app.main:app --host "$HOST" --port "$PORT"