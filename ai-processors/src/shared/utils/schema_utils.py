"""Schema utilities for checksum generation.

Provides deterministic schema hashing for change detection.
"""

import hashlib
import json
from typing import Dict, Any


def generate_schema_checksum(schema: Dict[str, Any]) -> str:
    """Generate a deterministic SHA-256 checksum for a JSON schema.

    The checksum is independent of key order to ensure consistency.

    Args:
        schema: JSON schema dictionary.

    Returns:
        Checksum string in format "sha256:abc123..."

    Example:
        >>> schema = {"type": "object", "properties": {"name": {"type": "string"}}}
        >>> checksum = generate_schema_checksum(schema)
        >>> checksum.startswith("sha256:")
        True
    """
    # Sort keys to ensure deterministic ordering
    schema_json = json.dumps(schema, sort_keys=True, separators=(',', ':'))

    # Generate SHA-256 hash
    hash_obj = hashlib.sha256(schema_json.encode('utf-8'))
    hex_digest = hash_obj.hexdigest()

    return f"sha256:{hex_digest}"
