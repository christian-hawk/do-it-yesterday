import os
import urllib3
import json
import boto3
from botocore.exceptions import ClientError

GITHUB_OWNER = "TeammateAI"
GITHUB_REPO = "tai-quality-and-compliance"
WORKFLOW_FILENAME = "dev-infra.yml"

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
    gh_token = get_secret("/dev/shutdown-scheduler/token")
    if not gh_token:
        return {
            "statusCode": 500,
            "body": "Error: GitHub token not found."
        }
    env_name = os.environ.get("ENV_NAME", "Environment")
    headers = {
        "Authorization": f"Bearer {gh_token}",
        "Accept": "application/vnd.github.v3+json"
    }
    http = urllib3.PoolManager()

    # Check latest workflow run
    runs_url = f"https://api.github.com/repos/{GITHUB_OWNER}/{GITHUB_REPO}/actions/workflows/{WORKFLOW_FILENAME}/runs?per_page=1&branch=dev"
    r = http.request("GET", runs_url, headers=headers)
    data = json.loads(r.data.decode("utf-8"))
    if r.status != 200:
        return {
            "statusCode": 500,
            "body": f"Error fetching workflow runs: {data.get('message', 'Unknown error')}"
        }

    if data.get("workflow_runs"):
        run = data["workflow_runs"][0]
        status = run["status"]  # "queued", "in_progress", "completed"

        if status in ["queued", "in_progress"]:
            # Redirect to /pending
            return {
                "statusCode": 302,
                "headers": {
                    "Location": "/pending"
                },
                "body": ""
            }

    # Otherwise, show wake-up button
    html = f"""
    <html>
    <head><style>
      body {{ background: #f5f5f5; font-family: sans-serif; text-align: center; padding-top: 50px; }}
      button {{ padding: 10px 20px; font-size: 16px; }}
    </style></head>
    <body>
      <h1>{env_name} is currently hibernating</h1>
      <form action="/" method="post">
        <button type="submit">Wake Up</button>
      </form>
    </body></html>
    """
    return {
        "statusCode": 200,
        "headers": {"Content-Type": "text/html"},
        "body": html
    }
