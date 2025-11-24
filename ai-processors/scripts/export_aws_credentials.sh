#!/bin/bash
# Script to export AWS credentials from a profile to an .env file

PROFILE="tai-qc-dev"
ENV_FILE=".env"

while [[ $# -gt 0 ]]; do
    case $1 in
        -p|--profile)
            PROFILE="$2"
            shift 2
            ;;
        -f|--file)
            ENV_FILE="$2"
            shift 2
            ;;
        *)
            echo "Usage: $0 [-p|--profile PROFILE] [-f|--file ENV_FILE]"
            echo "Defaults: profile=tai-qc-dev, file=.env"
            exit 1
            ;;
    esac
done

echo "Validating credentials for profile '$PROFILE'..."

# Validate if credentials are still valid
if ! aws sts get-caller-identity --profile "$PROFILE" > /dev/null 2>&1; then
    echo "Error: Credentials for profile '$PROFILE' are invalid or expired"
    echo "Run: aws sso login --profile $PROFILE"
    exit 1
fi

echo "Credentials are valid!"

# Export credentials from profile (works with SSO)
CREDS=$(aws configure export-credentials --profile $PROFILE --format env)
AWS_ACCESS_KEY_ID=$(echo "$CREDS" | grep "^export AWS_ACCESS_KEY_ID=" | cut -d'=' -f2)
AWS_SECRET_ACCESS_KEY=$(echo "$CREDS" | grep "^export AWS_SECRET_ACCESS_KEY=" | cut -d'=' -f2)
AWS_SESSION_TOKEN=$(echo "$CREDS" | grep "^export AWS_SESSION_TOKEN=" | cut -d'=' -f2)

# Check if credentials were actually retrieved
if [ -z "$AWS_ACCESS_KEY_ID" ] || [ -z "$AWS_SECRET_ACCESS_KEY" ]; then
    echo "Error: Could not retrieve credentials from profile '$PROFILE'"
    exit 1
fi

# Create file if it doesn't exist
touch "$ENV_FILE"

# Remove old credentials using portable approach
TMP_FILE=$(mktemp)
grep -v -e '^AWS_ACCESS_KEY_ID=' -e '^AWS_SECRET_ACCESS_KEY=' -e '^AWS_SESSION_TOKEN=' "$ENV_FILE" > "$TMP_FILE" && mv "$TMP_FILE" "$ENV_FILE"

# Add new credentials
echo "AWS_ACCESS_KEY_ID=$AWS_ACCESS_KEY_ID" >> "$ENV_FILE"
echo "AWS_SECRET_ACCESS_KEY=$AWS_SECRET_ACCESS_KEY" >> "$ENV_FILE"
echo "AWS_SESSION_TOKEN=$AWS_SESSION_TOKEN" >> "$ENV_FILE"

echo "Credentials from profile '$PROFILE' exported to $ENV_FILE"
