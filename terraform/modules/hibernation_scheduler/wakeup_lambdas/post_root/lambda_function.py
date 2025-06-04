import json
import urllib3
import boto3
from botocore.exceptions import ClientError

def get_secret(secret_name=None):
    role_arn = "arn:aws:iam::346729968912:role/secrets-manager-ghtoken-crossaccount-role"
    secret_name = secret_name
    region_name = "us-east-1"

    # Assume the cross-account role
    sts_client = boto3.client('sts')
    assumed_role = sts_client.assume_role(
        RoleArn=role_arn,
        RoleSessionName="AssumeRoleSession"
    )
    credentials = assumed_role['Credentials']

    # Use the assumed role credentials to access Secrets Manager
    secrets_client = boto3.client(
        'secretsmanager',
        region_name=region_name,
        aws_access_key_id=credentials['AccessKeyId'],
        aws_secret_access_key=credentials['SecretAccessKey'],
        aws_session_token=credentials['SessionToken']
    )

    get_secret_value_response = secrets_client.get_secret_value(
        SecretId=secret_name
    )
    secret_dict = json.loads(get_secret_value_response['SecretString'])
    return secret_dict['token']

def lambda_handler(event, context):


    # Trigger GitHub Actions via workflow_dispatch (placeholder)

    gh_token = get_secret("/dev/shutdown-scheduler/token")
    if not gh_token:
        return {
            "statusCode": 500,
            "body": "Error: GitHub token not found."
        }
    headers = {
        'Authorization': f'Bearer {gh_token}',
        'Accept': 'application/vnd.github.v3+json'
    }
    http = urllib3.PoolManager()
    url = "https://api.github.com/repos/TeammateAI/tai-quality-and-compliance/actions/workflows/dev-infra.yml/dispatches"
    data = json.dumps({"ref": "main"})
    r = http.request('POST', url, headers=headers, body=data)
    if r.status != 204:
        return {
            "statusCode": 500,
            "body": f"Error triggering workflow: {r.data.decode('utf-8')}"
        }

    return {
        "statusCode": 302,
        "headers": {"Location": "/pending"},
        "body": "Redirecting..."
    }
