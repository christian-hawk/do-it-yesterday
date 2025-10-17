"""Job ID generation utility.

Provides unique identifier generation for job tracking.
"""

import uuid


def generate_job_id() -> str:
    """Generate a unique job identifier.

    Returns:
        Unique job ID string (UUID4 format).

    Example:
        >>> job_id = generate_job_id()
        >>> len(job_id) > 0
        True
        >>> generate_job_id() != generate_job_id()
        True
    """
    return str(uuid.uuid4())
