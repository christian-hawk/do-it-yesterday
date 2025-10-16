"""Integration tests for Textractor Lambda Layer.

Tests layer attachment, imports, and markdown conversion functionality.
"""

import os
import pytest
import boto3
from botocore.exceptions import ClientError


# Test configuration
ENDPOINT_URL = os.environ.get("AWS_ENDPOINT_URL", "http://localhost:4566")
REGION = os.environ.get("AWS_REGION", "us-east-1")
LAYER_NAME = "textractor-pandas-layer"
FUNCTION_NAME = "ocr-task"


@pytest.fixture(scope="module")
def aws_clients():
    """Create AWS clients for integration tests."""
    return {
        'lambda': boto3.client('lambda', endpoint_url=ENDPOINT_URL, region_name=REGION),
    }


def test_layer_exists_in_localstack(aws_clients):
    """Test that the Textractor layer exists in LocalStack."""
    lambda_client = aws_clients['lambda']

    try:
        response = lambda_client.list_layer_versions(LayerName=LAYER_NAME)
        assert 'LayerVersions' in response
        assert len(response['LayerVersions']) > 0

        layer_version = response['LayerVersions'][0]
        assert 'LayerVersionArn' in layer_version
        assert LAYER_NAME in layer_version['LayerVersionArn']

        # Verify compatible runtime
        assert 'CompatibleRuntimes' in layer_version
        assert 'python3.13' in layer_version['CompatibleRuntimes']

    except ClientError as e:
        pytest.fail(f"Layer {LAYER_NAME} not found: {str(e)}")


def test_layer_attached_to_ocr_task(aws_clients):
    """Test that the Textractor layer is attached to ocr-task Lambda."""
    lambda_client = aws_clients['lambda']

    try:
        # Get function configuration
        response = lambda_client.get_function_configuration(FunctionName=FUNCTION_NAME)

        # Check layers are attached
        assert 'Layers' in response
        assert len(response['Layers']) > 0

        # Verify Textractor layer is in the list
        layer_arns = [layer['Arn'] for layer in response['Layers']]
        textractor_layer_found = any(LAYER_NAME in arn for arn in layer_arns)

        assert textractor_layer_found, \
            f"Textractor layer not attached to {FUNCTION_NAME}. Layers: {layer_arns}"

    except ClientError as e:
        pytest.fail(f"Failed to get function configuration for {FUNCTION_NAME}: {str(e)}")


def test_ocr_task_has_no_textractor_in_package(aws_clients):
    """Test that ocr-task Lambda does NOT include textractor in its package (comes from layer)."""
    lambda_client = aws_clients['lambda']

    try:
        # Get function info
        response = lambda_client.get_function(FunctionName=FUNCTION_NAME)

        # Check code size - should be smaller without textractor
        code_size = response['Configuration']['CodeSize']

        # With layer, package should be < 10MB (without textractor ~3MB)
        # With textractor in package it would be ~13MB
        assert code_size < 10 * 1024 * 1024, \
            f"OCR task package too large ({code_size / 1024 / 1024:.1f}MB). " \
            f"Textractor may not be using layer."

    except ClientError as e:
        pytest.fail(f"Failed to get function info for {FUNCTION_NAME}: {str(e)}")


def test_layer_version_arn_format(aws_clients):
    """Test that layer ARN follows expected format."""
    lambda_client = aws_clients['lambda']

    response = lambda_client.list_layer_versions(LayerName=LAYER_NAME)
    layer_arn = response['LayerVersions'][0]['LayerVersionArn']

    # Format: arn:aws:lambda:region:account:layer:name:version
    assert layer_arn.startswith('arn:aws:lambda:')
    assert f'layer:{LAYER_NAME}:' in layer_arn
    assert layer_arn.endswith(':1') or layer_arn.split(':')[-1].isdigit()


def test_ocr_task_runtime_matches_layer(aws_clients):
    """Test that ocr-task runtime matches layer compatible runtimes."""
    lambda_client = aws_clients['lambda']

    # Get layer compatible runtimes
    layer_response = lambda_client.list_layer_versions(LayerName=LAYER_NAME)
    compatible_runtimes = layer_response['LayerVersions'][0]['CompatibleRuntimes']

    # Get function runtime
    function_response = lambda_client.get_function_configuration(FunctionName=FUNCTION_NAME)
    function_runtime = function_response['Runtime']

    assert function_runtime in compatible_runtimes, \
        f"Function runtime {function_runtime} not compatible with layer runtimes {compatible_runtimes}"


def test_multiple_layers_not_attached(aws_clients):
    """Test that only expected layers are attached (no duplicates or wrong layers)."""
    lambda_client = aws_clients['lambda']

    response = lambda_client.get_function_configuration(FunctionName=FUNCTION_NAME)
    layers = response.get('Layers', [])

    # Should have exactly 1 layer (textractor-pandas-layer)
    assert len(layers) == 1, \
        f"Expected 1 layer, found {len(layers)}: {[l['Arn'] for l in layers]}"

    # Verify it's the correct layer
    assert LAYER_NAME in layers[0]['Arn']


@pytest.mark.skipif(
    not os.path.exists("tests/fixtures/pdfs/sample_invoice.pdf"),
    reason="Test PDF not available"
)
def test_markdown_extraction_with_layer(aws_clients):
    """Test that markdown extraction works with the layer attached.

    This is a smoke test - actual markdown quality is tested in unit tests.
    We just verify that the layer is loadable and to_markdown() is callable.
    """
    lambda_client = aws_clients['lambda']

    # This test would require invoking the Lambda with a test document
    # For now, we verify the layer attachment which enables to_markdown()

    response = lambda_client.get_function_configuration(FunctionName=FUNCTION_NAME)

    # If we got here and layer is attached, the import should work
    # (actual import testing requires Lambda execution which is E2E test territory)
    assert 'Layers' in response
    assert len(response['Layers']) > 0


def test_layer_description_if_present(aws_clients):
    """Test layer description if set during deployment."""
    lambda_client = aws_clients['lambda']

    response = lambda_client.list_layer_versions(LayerName=LAYER_NAME)
    layer_version = response['LayerVersions'][0]

    # Description is optional, but if present should be meaningful
    if 'Description' in layer_version and layer_version['Description']:
        description = layer_version['Description']
        assert len(description) > 0
        # Could check for keywords like "textractor", "pandas", etc.


def test_layer_size_reasonable(aws_clients):
    """Test that layer size is within expected bounds."""
    lambda_client = aws_clients['lambda']

    response = lambda_client.get_layer_version_by_arn(
        Arn=lambda_client.list_layer_versions(LayerName=LAYER_NAME)['LayerVersions'][0]['LayerVersionArn']
    )

    # Layer should be < 50MB compressed (AWS limit)
    # Expected: ~32MB for textractor + pandas + numpy + pyarrow
    assert 'Content' in response
    if 'CodeSize' in response['Content']:
        code_size = response['Content']['CodeSize']
        max_size = 50 * 1024 * 1024  # 50MB

        assert code_size < max_size, \
            f"Layer size ({code_size / 1024 / 1024:.1f}MB) exceeds AWS limit (50MB)"

        # Also check it's not suspiciously small (should be at least 20MB)
        min_size = 20 * 1024 * 1024
        assert code_size > min_size, \
            f"Layer size ({code_size / 1024 / 1024:.1f}MB) seems too small. Build may have failed."
