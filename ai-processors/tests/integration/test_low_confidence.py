import json
import boto3

LAMBDA_ENDPOINT = 'http://localhost:4566'

def test_low_confidence_response():
    lambda_client = boto3.client('lambda', endpoint_url=LAMBDA_ENDPOINT)

    schema = json.load(open('tests/fixtures/schemas/receipt_schema.json'))
    llm_event = {"jobId": "test-001", "schema": schema,
                 "ocrResult": {"s3_raw_result_key": "ocr-results/test-001/raw.json"}}

    llm_response = lambda_client.invoke(
        FunctionName='llm-task',
        InvocationType='RequestResponse',
        Payload=json.dumps(llm_event)
    )
    llm_result = json.loads(llm_response['Payload'].read())

    val_event = {"jobId": "test-001", "schema": schema, "llmResult": llm_result, "retryCount": 2}

    val_response = lambda_client.invoke(
        FunctionName='llm-validation-task',
        InvocationType='RequestResponse',
        Payload=json.dumps(val_event)
    )
    val_result = json.loads(val_response['Payload'].read())

    assert val_result['validation_status'] == 'LOW_CONFIDENCE'


def test_low_confidence_2_retries_shouldRetry_false():
    lambda_client = boto3.client('lambda', endpoint_url=LAMBDA_ENDPOINT)

    schema = json.load(open('tests/fixtures/schemas/receipt_schema.json'))
    llm_event = {"jobId": "test-001", "schema": schema,
                 "ocrResult": {"s3_raw_result_key": "ocr-results/test-001/raw.json"}}

    llm_response = lambda_client.invoke(
        FunctionName='llm-task',
        InvocationType='RequestResponse',
        Payload=json.dumps(llm_event)
    )
    llm_result = json.loads(llm_response['Payload'].read())

    val_event = {"jobId": "test-001", "schema": schema, "llmResult": llm_result, "retryCount": 2}

    val_response = lambda_client.invoke(
        FunctionName='llm-validation-task',
        InvocationType='RequestResponse',
        Payload=json.dumps(val_event)
    )
    val_result = json.loads(val_response['Payload'].read())

    assert val_result['shouldRetry'] is False


def test_low_confidence_with_retryCount_0():
    lambda_client = boto3.client('lambda', endpoint_url=LAMBDA_ENDPOINT)

    schema = json.load(open('tests/fixtures/schemas/receipt_schema.json'))
    llm_event = {"jobId": "test-003", "schema": schema,
                 "ocrResult": {"s3_raw_result_key": "ocr-results/test-001/raw.json"}}

    llm_response = lambda_client.invoke(
        FunctionName='llm-task',
        InvocationType='RequestResponse',
        Payload=json.dumps(llm_event)
    )
    llm_result = json.loads(llm_response['Payload'].read())

    val_event = {"jobId": "test-003", "schema": schema, "llmResult": llm_result, "retryCount": 0}

    val_response = lambda_client.invoke(
        FunctionName='llm-validation-task',
        InvocationType='RequestResponse',
        Payload=json.dumps(val_event)
    )
    val_result = json.loads(val_response['Payload'].read())

    assert val_result['validation_status'] == 'LOW_CONFIDENCE'


def test_low_confidence_should_have_errors():
    lambda_client = boto3.client('lambda', endpoint_url=LAMBDA_ENDPOINT)

    schema = json.load(open('tests/fixtures/schemas/receipt_schema.json'))
    llm_event = {"jobId": "test-004", "schema": schema,
                 "ocrResult": {"s3_raw_result_key": "ocr-results/test-001/raw.json"}}

    llm_response = lambda_client.invoke(
        FunctionName='llm-task',
        InvocationType='RequestResponse',
        Payload=json.dumps(llm_event)
    )
    llm_result = json.loads(llm_response['Payload'].read())

    val_event = {"jobId": "test-004", "schema": schema, "llmResult": llm_result, "retryCount": 0}

    val_response = lambda_client.invoke(
        FunctionName='llm-validation-task',
        InvocationType='RequestResponse',
        Payload=json.dumps(val_event)
    )
    val_result = json.loads(val_response['Payload'].read())

    assert 'errors' in val_result


def test_low_confidence_should_contain_errors():
    lambda_client = boto3.client('lambda', endpoint_url=LAMBDA_ENDPOINT)

    schema = json.load(open('tests/fixtures/schemas/receipt_schema.json'))
    llm_event = {"jobId": "test-005", "schema": schema,
                 "ocrResult": {"s3_raw_result_key": "ocr-results/test-001/raw.json"}}

    llm_response = lambda_client.invoke(
        FunctionName='llm-task',
        InvocationType='RequestResponse',
        Payload=json.dumps(llm_event)
    )
    llm_result = json.loads(llm_response['Payload'].read())

    val_event = {"jobId": "test-005", "schema": schema, "llmResult": llm_result, "retryCount": 0}

    val_response = lambda_client.invoke(
        FunctionName='llm-validation-task',
        InvocationType='RequestResponse',
        Payload=json.dumps(val_event)
    )
    val_result = json.loads(val_response['Payload'].read())

    errors = val_result['errors']
    assert {"message": "'breathes' is not of type 'number'", "path": "$.quantity"} in errors
    assert {"message": "'Worldwide' is not of type 'number'", "path": "$.price"} in errors
    assert {"message": "'1 cadillac' is not of type 'number'", "path": "$.discount"} in errors
    assert {"message": "'one thousand three hundred' is not of type 'number'", "path": "$.total"} in errors
