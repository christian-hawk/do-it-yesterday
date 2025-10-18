import pytest
from src.lambdas.llm_validation_task.handler import validate_against_schema


def test_validate_against_schema_valid():
    schema = {
        "type": "object",
        "properties": {
            "name": {"type": "string"},
            "age": {"type": "number"}
        },
        "required": ["name"]
    }
    data = {"name": "John", "age": 30}

    is_valid, errors = validate_against_schema(data, schema)

    assert is_valid is True
    assert errors == []
