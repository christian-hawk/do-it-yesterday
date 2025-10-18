from jsonschema import Draft7Validator


def validate_against_schema(data: dict, schema: dict) -> tuple[bool, list[dict[str, str]]]:
    validator = Draft7Validator(schema)
    validation_errors = []

    for error in validator.iter_errors(data):
        path_parts = ".".join(str(p) for p in error.absolute_path)
        path = f"$.{path_parts}" if path_parts else "$"
        validation_errors.append({
            "path": path,
            "message": error.message
        })

    return len(validation_errors) == 0, validation_errors
