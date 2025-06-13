import os
import json
import urllib3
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
    headers = {
        "Authorization": f"Bearer {gh_token}",
        "Accept": "application/vnd.github.v3+json"
    }
    http = urllib3.PoolManager()

    # Get the most recent workflow run for the workflow file
    runs_url = f"https://api.github.com/repos/{GITHUB_OWNER}/{GITHUB_REPO}/actions/workflows/{WORKFLOW_FILENAME}/runs?per_page=1&branch=dev"
    r = http.request("GET", runs_url, headers=headers)
    data = json.loads(r.data.decode("utf-8"))
    if r.status != 200:
        return {
            "statusCode": 500,
            "body": f"Error fetching workflow runs: {data.get('message', 'Unknown error')}"
        }
    # Basic status check
    if not data.get("workflow_runs"):
        status_html = "<h2>No workflow runs found. Contact admin.</h2>"
    else:
        run = data["workflow_runs"][0]
        status = run["status"]           # e.g., 'completed', 'in_progress'
        conclusion = run.get("conclusion")  # e.g., 'success', 'failure'

        if status == "completed" and conclusion == "success":
            # Refresh to wait for DNS
            status_html = """
            <h2>Environment started successfully.</h2>
            <p>Waiting a few minutes for DNS to update. Page will auto-refresh.</p>
            <p>If the page doesn't update within 10 minutes, try flushing your DNS cache:</p>
            <div style="text-align: left; display: inline-block; margin-top: 1em; font-size: 14px;">
                <strong>macOS:</strong><br>
                Open Terminal and run:<br>
                <code>sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder</code><br><br>
                
                <strong>Windows:</strong><br>
                Open Command Prompt as Administrator and run:<br>
                <code>ipconfig /flushdns</code><br><br>
                
                <strong>Linux:</strong><br>
                (May vary by distro; try the following in Terminal)<br>
                <code>sudo systemd-resolve --flush-caches</code><br>
                or<br>
                <code>sudo /etc/init.d/dns-clean restart</code><br>
            </div>
            <script>setTimeout(() => location.reload(), 15000);</script>
            """
        elif status == "completed" and conclusion != "success":
            status_html = "<h2>Failed to start environment. Please contact admin.</h2>"
        else:
            status_html = "<h2>Environment is still waking up. Please wait...</h2>"
            status_html = """
            <h2>h2>Environment is still waking up. Please wait...</h2>
            <p>Waiting a few minutes for DNS to update. Page will auto-refresh.</p>
            <p>If the page doesn't update within 10 minutes, try flushing your DNS cache:</p>
            <div style="text-align: left; display: inline-block; margin-top: 1em; font-size: 14px;">
                <strong>macOS:</strong><br>
                Open Terminal and run:<br>
                <code>sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder</code><br><br>
                
                <strong>Windows:</strong><br>
                Open Command Prompt as Administrator and run:<br>
                <code>ipconfig /flushdns</code><br><br>
                
                <strong>Linux:</strong><br>
                (May vary by distro; try the following in Terminal)<br>
                <code>sudo systemd-resolve --flush-caches</code><br>
                or<br>
                <code>sudo /etc/init.d/dns-clean restart</code><br>
            </div>
            <script>setTimeout(() => location.reload(), 15000);</script>
            """
    # Final HTML page
    html = f"""
    <html>
    <head><style>
      body {{ background: #fff8dc; font-family: sans-serif; text-align: center; padding-top: 50px; }}
      h2 {{ font-size: 24px; }}
    </style></head>
    <body>
      {status_html}
    </body></html>
    """

    return {
        "statusCode": 200,
        "headers": {"Content-Type": "text/html"},
        "body": html
    }
