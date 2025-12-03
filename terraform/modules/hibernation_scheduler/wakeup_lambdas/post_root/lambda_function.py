import json
import urllib3
import boto3
import os
from botocore.exceptions import ClientError

def parse_list(env_key):
    val = os.environ.get(env_key, "")
    return [v.strip() for v in val.split(",") if v.strip()]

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
    environment_name = os.environ.get("ENVIRONMENT_NAME", "dev")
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
    url = f"https://api.github.com/repos/TeammateAI/tai-quality-and-compliance/actions/workflows/{environment_name}-infra.yml/dispatches"
    refs_map = {
        "prod": "main",
        "staging": "staging",
        "dev": "dev"
    } 
    data = json.dumps({"ref": refs_map.get(environment_name, "dev")})
    r = http.request('POST', url, headers=headers, body=data)
    if r.status != 204:
        return {
            "statusCode": 500,
            "body": f"Error triggering workflow: {r.data.decode('utf-8')}"
        }
    
    if os.environ.get("SHUTDOWN_RDS") == "true":
        rds = boto3.client("rds")
        for db_id in parse_list("RDS_INSTANCES"):
            try:
                # Check current status of the DB instance
                response = rds.describe_db_instances(DBInstanceIdentifier=db_id)
                status = response['DBInstances'][0]['DBInstanceStatus']
                
                if status == "stopped":
                    print(f"Starting RDS instance: {db_id}")
                    rds.start_db_instance(DBInstanceIdentifier=db_id)
                else:
                    print(f"RDS instance {db_id} is in state '{status}', skipping start.")
            
            except ClientError as e:
                print(f"Error accessing RDS instance {db_id}: {e}")
                raise

    return {
        "statusCode": 302,
        "headers": {"Location": "/pending"},
        "body": "Redirecting..."
    }
