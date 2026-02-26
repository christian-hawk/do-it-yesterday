"""AWS-specific utilities."""

import os
from contextlib import contextmanager


@contextmanager
def temporary_aws_env(remove_endpoint: bool = False, remove_session_token: bool = False):
    """Temporarily configures AWS environment for real AWS service access.

    This is useful for forcing boto3/Textractor to connect to real AWS
    services from within a LocalStack-configured environment.

    In LocalStack Lambda environments, LocalStack overwrites AWS_ACCESS_KEY_ID
    and AWS_SECRET_ACCESS_KEY with temporary credentials. Real AWS credentials
    are passed as REAL_AWS_ACCESS_KEY_ID and REAL_AWS_SECRET_ACCESS_KEY.
    This context manager temporarily replaces the LocalStack credentials with
    the real ones.

    Args:
        remove_endpoint: Remove AWS_ENDPOINT_URL if True.
        remove_session_token: Remove AWS_SESSION_TOKEN if True.
    """
    saved_endpoint = os.environ.pop('AWS_ENDPOINT_URL', None) if remove_endpoint else None
    saved_token = os.environ.pop('AWS_SESSION_TOKEN', None) if remove_session_token else None

    # Replace LocalStack credentials with real AWS credentials if available
    saved_access_key = None
    saved_secret_key = None
    if remove_endpoint and 'REAL_AWS_ACCESS_KEY_ID' in os.environ:
        saved_access_key = os.environ.get('AWS_ACCESS_KEY_ID')
        saved_secret_key = os.environ.get('AWS_SECRET_ACCESS_KEY')
        os.environ['AWS_ACCESS_KEY_ID'] = os.environ['REAL_AWS_ACCESS_KEY_ID']
        os.environ['AWS_SECRET_ACCESS_KEY'] = os.environ['REAL_AWS_SECRET_ACCESS_KEY']

    try:
        yield
    finally:
        # Restore LocalStack environment
        if saved_endpoint:
            os.environ['AWS_ENDPOINT_URL'] = saved_endpoint
        if saved_token:
            os.environ['AWS_SESSION_TOKEN'] = saved_token
        if saved_access_key:
            os.environ['AWS_ACCESS_KEY_ID'] = saved_access_key
        if saved_secret_key:
            os.environ['AWS_SECRET_ACCESS_KEY'] = saved_secret_key
