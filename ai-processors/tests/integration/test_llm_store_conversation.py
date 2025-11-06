import json
import os
import boto3
from src.shared.models.session import Conversation

BUCKET_NAME = os.environ.get('BUCKET_NAME', 'doc-pipe-poc-bucket')
LAMBDA_ENDPOINT = 'http://localhost:4566'

def test_llm_store_conversation():
    lambda_client = boto3.client('lambda', endpoint_url=LAMBDA_ENDPOINT)
    s3 = boto3.client('s3', endpoint_url=LAMBDA_ENDPOINT)

    schema = json.load(open('tests/fixtures/schemas/receipt_schema.json'))
    event = {"jobId": "test-conv-001", "schema": schema,
             "ocrResult": {"s3_raw_result_key": "ocr-results/test-001/raw.json"}}

    lambda_client.invoke(
        FunctionName='llm-task',
        InvocationType='RequestResponse',
        Payload=json.dumps(event)
    )

    conversation_json = s3.get_object(
        Bucket=BUCKET_NAME,
        Key='conversations/test-conv-001/conversation.json'
    )['Body'].read()

    Conversation.model_validate_json(conversation_json)


def test_1st_retry_should_append_to_existing_conversation():
    lambda_client = boto3.client('lambda', endpoint_url=LAMBDA_ENDPOINT)
    s3 = boto3.client('s3', endpoint_url=LAMBDA_ENDPOINT)

    schema = json.load(open('tests/fixtures/schemas/receipt_schema.json'))

    # Clean up any existing conversation from previous test runs
    try:
        s3.delete_object(Bucket=BUCKET_NAME, Key='conversations/test-retry-001/conversation.json')
    except:
        pass

    event = {"jobId": "test-retry-001", "schema": schema,
             "ocrResult": {"s3_raw_result_key": "ocr-results/test-001/raw.json"}}
    lambda_client.invoke(
        FunctionName='llm-task',
        InvocationType='RequestResponse',
        Payload=json.dumps(event)
    )

    event['retryCount'] = 1
    event['validationErrors'] = [{"path": "$.quantity", "message": "'breathes' is not of type 'number'"}]
    lambda_client.invoke(
        FunctionName='llm-task',
        InvocationType='RequestResponse',
        Payload=json.dumps(event)
    )

    conversation_json = s3.get_object(
        Bucket=BUCKET_NAME,
        Key='conversations/test-retry-001/conversation.json'
    )['Body'].read()

    conversation = Conversation.model_validate_json(conversation_json)
    assert len(conversation.messages) == 2


def test_user_message_should_not_repeat():
    lambda_client = boto3.client('lambda', endpoint_url=LAMBDA_ENDPOINT)
    s3 = boto3.client('s3', endpoint_url=LAMBDA_ENDPOINT)

    schema = json.load(open('tests/fixtures/schemas/receipt_schema.json'))

    try:
        s3.delete_object(Bucket=BUCKET_NAME, Key='conversations/test-no-repeat-001/conversation.json')
    except:
        pass

    event = {"jobId": "test-no-repeat-001", "schema": schema,
             "ocrResult": {"s3_raw_result_key": "ocr-results/test-001/raw.json"}}
    lambda_client.invoke(
        FunctionName='llm-task',
        InvocationType='RequestResponse',
        Payload=json.dumps(event)
    )

    event['retryCount'] = 1
    event['validationErrors'] = [
        {"path": "$.quantity", "message": "'breathes' is not of type 'number'"},
        {"path": "$.price", "message": "'Worldwide' is not of type 'number'"}
    ]
    lambda_client.invoke(
        FunctionName='llm-task',
        InvocationType='RequestResponse',
        Payload=json.dumps(event)
    )

    conversation_json = s3.get_object(
        Bucket=BUCKET_NAME,
        Key='conversations/test-no-repeat-001/conversation.json'
    )['Body'].read()

    conversation = Conversation.model_validate_json(conversation_json)

    user_messages = [msg.user for msg in conversation.messages]
    unique_messages = set(user_messages)

    assert len(user_messages) == len(unique_messages)


def test_user_message_should_not_repeat_with_2_retries():
    lambda_client = boto3.client('lambda', endpoint_url=LAMBDA_ENDPOINT)
    s3 = boto3.client('s3', endpoint_url=LAMBDA_ENDPOINT)

    schema = json.load(open('tests/fixtures/schemas/receipt_schema.json'))

    try:
        s3.delete_object(Bucket=BUCKET_NAME, Key='conversations/test-2-retries-001/conversation.json')
    except:
        pass

    event = {"jobId": "test-2-retries-001", "schema": schema,
             "ocrResult": {"s3_raw_result_key": "ocr-results/test-001/raw.json"}}
    lambda_client.invoke(
        FunctionName='llm-task',
        InvocationType='RequestResponse',
        Payload=json.dumps(event)
    )

    event['retryCount'] = 1
    event['validationErrors'] = [
        {"path": "$.quantity", "message": "'breathes' is not of type 'number'"},
        {"path": "$.price", "message": "'Worldwide' is not of type 'number'"}
    ]
    lambda_client.invoke(
        FunctionName='llm-task',
        InvocationType='RequestResponse',
        Payload=json.dumps(event)
    )

    event['retryCount'] = 2
    event['validationErrors'] = [
        {"path": "$.quantity", "message": "'breathes' is not of type 'number'"},
    ]
    lambda_client.invoke(
        FunctionName='llm-task',
        InvocationType='RequestResponse',
        Payload=json.dumps(event)
    )

    conversation_json = s3.get_object(
        Bucket=BUCKET_NAME,
        Key='conversations/test-2-retries-001/conversation.json'
    )['Body'].read()

    conversation = Conversation.model_validate_json(conversation_json)

    user_messages = [msg.user for msg in conversation.messages]
    unique_messages = set(user_messages)

    assert len(user_messages) == len(unique_messages)

def test_total_processing_time_should_be_sum_of_all_processing_times():
    lambda_client = boto3.client('lambda', endpoint_url=LAMBDA_ENDPOINT)
    s3 = boto3.client('s3', endpoint_url=LAMBDA_ENDPOINT)

    schema = json.load(open('tests/fixtures/schemas/receipt_schema.json'))

    try:
        s3.delete_object(Bucket=BUCKET_NAME, Key='conversations/test-2-retries-001/conversation.json')
    except:
        pass

    event = {"jobId": "test-2-retries-001", "schema": schema,
             "ocrResult": {"s3_raw_result_key": "ocr-results/test-001/raw.json"}}
    lambda_client.invoke(
        FunctionName='llm-task',
        InvocationType='RequestResponse',
        Payload=json.dumps(event)
    )

    event['retryCount'] = 1
    event['validationErrors'] = [
        {"path": "$.quantity", "message": "'breathes' is not of type 'number'"},
        {"path": "$.price", "message": "'Worldwide' is not of type 'number'"}
    ]
    lambda_client.invoke(
        FunctionName='llm-task',
        InvocationType='RequestResponse',
        Payload=json.dumps(event)
    )

    event['retryCount'] = 2
    event['validationErrors'] = [
        {"path": "$.quantity", "message": "'breathes' is not of type 'number'"},
    ]
    lambda_client.invoke(
        FunctionName='llm-task',
        InvocationType='RequestResponse',
        Payload=json.dumps(event)
    )

    conversation_json = s3.get_object(
        Bucket=BUCKET_NAME,
        Key='conversations/test-2-retries-001/conversation.json'
    )['Body'].read()

    conversation = Conversation.model_validate_json(conversation_json)

    processing_time_sum = sum(msg.processing_time_seconds for msg in conversation.messages)

    assert conversation.total_processing_time_seconds == processing_time_sum



def test_total_tokens_should_be_sum_of_all_tokens_used():
    lambda_client = boto3.client('lambda', endpoint_url=LAMBDA_ENDPOINT)
    s3 = boto3.client('s3', endpoint_url=LAMBDA_ENDPOINT)

    schema = json.load(open('tests/fixtures/schemas/receipt_schema.json'))

    try:
        s3.delete_object(Bucket=BUCKET_NAME, Key='conversations/test-2-retries-001/conversation.json')
    except:
        pass

    event = {"jobId": "test-2-retries-001", "schema": schema,
             "ocrResult": {"s3_raw_result_key": "ocr-results/test-001/raw.json"}}
    lambda_client.invoke(
        FunctionName='llm-task',
        InvocationType='RequestResponse',
        Payload=json.dumps(event)
    )

    event['retryCount'] = 1
    event['validationErrors'] = [
        {"path": "$.quantity", "message": "'breathes' is not of type 'number'"},
        {"path": "$.price", "message": "'Worldwide' is not of type 'number'"}
    ]
    lambda_client.invoke(
        FunctionName='llm-task',
        InvocationType='RequestResponse',
        Payload=json.dumps(event)
    )

    event['retryCount'] = 2
    event['validationErrors'] = [
        {"path": "$.quantity", "message": "'breathes' is not of type 'number'"},
    ]
    lambda_client.invoke(
        FunctionName='llm-task',
        InvocationType='RequestResponse',
        Payload=json.dumps(event)
    )

    conversation_json = s3.get_object(
        Bucket=BUCKET_NAME,
        Key='conversations/test-2-retries-001/conversation.json'
    )['Body'].read()

    conversation = Conversation.model_validate_json(conversation_json)

    total_prompt_tokens = sum(msg.token_usage['prompt_tokens'] for msg in conversation.messages)
    total_completion_tokens = sum(msg.token_usage['completion_tokens'] for msg in conversation.messages)

    assert conversation.total_token_usage['prompt_tokens'] == total_prompt_tokens
    assert conversation.total_token_usage['completion_tokens'] == total_completion_tokens


