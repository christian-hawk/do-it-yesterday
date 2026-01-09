"""Structured JSON logging utility.

Provides consistent logging format across all Lambda functions with jobId tracking.
"""

import logging
import json
import sys
from datetime import datetime, timezone
from typing import Any, Dict
import os

LOG_LEVEL = os.environ.get('LOG_LEVEL', 'INFO').upper()

class JSONFormatter(logging.Formatter):
    """Custom formatter that outputs logs as JSON."""

    def format(self, record: logging.LogRecord) -> str:
        """Format log record as JSON.

        Args:
            record: Log record to format.

        Returns:
            JSON string with log data.
        """
        log_data: Dict[str, Any] = {
            "timestamp": datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.%fZ'),
            "level": record.levelname,
            "message": record.getMessage(),
            "module": record.module,
            "function": record.funcName,
        }

        used_fields = {
            'levelname', 'module', 'funcName',
            'msg', 'args',  # used by getMessage()
        }
        internal_fields = {
            'name', 'created', 'filename', 'levelno', 'lineno', 'pathname',
            'process', 'processName', 'relativeCreated', 'thread', 'threadName',
            'exc_info', 'exc_text', 'stack_info', 'msecs', 'taskName',
            'getMessage'  
        }

        # Collect extra fields (excluding used and internal ones)
        excluded = used_fields | internal_fields
        extra_fields = {
            key: value for key, value in record.__dict__.items()
            if key not in excluded
        }
        
        # Add them in alphabetical order
        for key in sorted(extra_fields.keys()):
            # Convert job_id to jobId for consistency
            if key == 'job_id':
                log_data['jobId'] = extra_fields[key]
            else:
                log_data[key] = extra_fields[key]

        # Add any exception info
        if record.exc_info:
            log_data['exception'] = self.formatException(record.exc_info)

        return json.dumps(log_data)


def get_logger(name: str) -> logging.Logger:
    """Get a logger instance that auto-applies JSONFormatter to all handlers.

    Args:
        name: Logger name (typically module name).

    Returns:
        Configured logger instance.

    Example:
        >>> logger = get_logger("ocr_handler")
        >>> logger.info("Processing document", extra={"job_id": "abc123"})
    """
    logger = logging.getLogger(name)

    # Only configure once per logger name
    if not hasattr(logger, '_configured'):
        logger.setLevel(getattr(logging, LOG_LEVEL, logging.INFO))
        logger.propagate = False
        logger.handlers.clear()

        # Add default handler for stdout (Lambda CloudWatch)
        default_handler = logging.StreamHandler(sys.stdout)
        default_handler.setFormatter(JSONFormatter())
        logger.addHandler(default_handler)

        # Override addHandler to auto-apply JSONFormatter to additional handlers
        original_add_handler = logger.addHandler

        def add_handler_with_formatter(handler):
            if handler.formatter is None:
                handler.setFormatter(JSONFormatter())
            original_add_handler(handler)

        logger.addHandler = add_handler_with_formatter  # pyright: ignore[reportAttributeAccessIssue]

        logger._configured = True  # pyright: ignore[reportAttributeAccessIssue]

    return logger
