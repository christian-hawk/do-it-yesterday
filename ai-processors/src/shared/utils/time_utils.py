"""Timestamp utilities for ISO 8601 formatting.

Provides consistent timestamp generation and parsing across the pipeline.
"""

from datetime import datetime, timezone


def get_current_timestamp() -> str:
    """Get current UTC timestamp in ISO 8601 format.

    Returns:
        ISO 8601 timestamp string ending with 'Z' (e.g., "2025-09-30T10:00:00Z")

    Example:
        >>> timestamp = get_current_timestamp()
        >>> timestamp.endswith('Z')
        True
    """
    return datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def parse_timestamp(iso_timestamp: str) -> datetime:
    """Parse ISO 8601 timestamp string to datetime object.

    Args:
        iso_timestamp: ISO 8601 formatted timestamp (e.g., "2025-09-30T10:00:00Z")

    Returns:
        datetime object in UTC timezone

    Example:
        >>> dt = parse_timestamp("2025-09-30T10:00:00Z")
        >>> dt.year
        2025
    """
    # Replace 'Z' with '+00:00' for proper timezone parsing
    normalized = iso_timestamp.replace('Z', '+00:00')
    return datetime.fromisoformat(normalized)
