"""AWS-specific utilities."""

import os
from contextlib import contextmanager


@contextmanager
def temporary_aws_env(remove_endpoint: bool = False, remove_session_token: bool = False):
    """Temporarily removes AWS env vars, restores on exit.

    This is useful for forcing boto3/Textractor to connect to real AWS
    services from within a LocalStack-configured environment.

    Args:
        remove_endpoint: Remove AWS_ENDPOINT_URL if True.
        remove_session_token: Remove AWS_SESSION_TOKEN if True.
    """
    saved_endpoint = os.environ.pop('AWS_ENDPOINT_URL', None) if remove_endpoint else None
    saved_token = os.environ.pop('AWS_SESSION_TOKEN', None) if remove_session_token else None

    try:
        yield
    finally:
        if saved_endpoint:
            os.environ['AWS_ENDPOINT_URL'] = saved_endpoint
        if saved_token:
            os.environ['AWS_SESSION_TOKEN'] = saved_token
