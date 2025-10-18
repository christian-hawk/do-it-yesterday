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


def test_validate_against_schema_invalid_type():
    schema = {
        "type": "object",
        "properties": {
            "name": {"type": "string"},
            "age": {"type": "number"}
        },
        "required": ["name"]
    }
    data = {"name": "John", "age": "thirty"}

    is_valid, errors = validate_against_schema(data, schema)

    assert is_valid is False
    assert len(errors) == 1
    assert errors[0]["path"] == "$.age"
    assert "number" in errors[0]["message"].lower() or "string" in errors[0]["message"].lower()


def test_validate_against_schema_missing_required():
    schema = {
        "type": "object",
        "properties": {
            "name": {"type": "string"},
            "age": {"type": "number"}
        },
        "required": ["name"]
    }
    data = {"age": 30}

    is_valid, errors = validate_against_schema(data, schema)

    assert is_valid is False
    assert len(errors) == 1
    assert errors[0]["path"] == "$"
    assert "name" in errors[0]["message"].lower() and "required" in errors[0]["message"].lower()
