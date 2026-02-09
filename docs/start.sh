#!/bin/bash

# Set default credentials if not provided in environment
export DOCS_LOGIN=${DOCS_LOGIN:-admin}
export DOCS_PASSWORD=${DOCS_PASSWORD:-password}

echo "Starting Q&C Docs Viewer..."
echo "Access using credentials:"
echo "Username: $DOCS_LOGIN"
echo "Password: $DOCS_PASSWORD"
echo
echo "Documentation will be available at http://localhost:8000"
echo "Press Ctrl+C to stop the server"

# Run the FastAPI app with uvicorn
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
