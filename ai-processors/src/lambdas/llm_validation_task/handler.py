from jsonschema import Draft7Validator


def format_validation_errors(errors: list[dict[str, str]]) -> str:
    if not errors:
        return ""

    formatted_lines = [f"{err['path']}: {err['message']}" for err in errors[:5]]

    if len(errors) > 5:
        formatted_lines.append(f"... and {len(errors) - 5} more errors")

    return "\n".join(formatted_lines)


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


def update_session_validation_result(
    session_data: dict,
    validation_result: dict
) -> dict:
    if session_data.get("attempts"):
        session_data["attempts"][-1]["validationResult"] = validation_result
    return session_data


def finalize_session(session_data: dict, final_result: dict) -> dict:
    session_data["finalResult"] = final_result
    return session_data
