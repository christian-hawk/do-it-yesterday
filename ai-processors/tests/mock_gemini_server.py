#!/usr/bin/env python3
"""Mock Gemini API server for integration tests."""

from flask import Flask, request, jsonify

app = Flask(__name__)


def is_invalid(payload):
    """Check if payload contains invalid test fixture markers."""
    text = payload['contents'][0]['parts'][0]['text']
    return "South America" in text and "HotDog with mustard" in text


def is_retry_with_errors(payload):
    """Check if payload is a retry with validation errors."""
    contents = payload.get('contents', [])

    # Must have at least 2 contents (previous conversation)
    if len(contents) < 2:
        return False

    # Check if latest user message contains validation errors
    latest_user_msg = contents[-1]['parts'][0]['text']

    return ("$.quantity" in latest_user_msg and
            "'breathes' is not of type 'number'" in latest_user_msg and
            "$.price" in latest_user_msg and
            "'Worldwide' is not of type 'number'" in latest_user_msg)


@app.route('/v1beta/models/<path:model>', methods=['POST'])
def mock_gemini(model):
    """Mock Gemini API endpoint."""
    payload = request.get_json()
    print(f"[MOCK] Received POST request for model: {model}", flush=True)
    print(f"[MOCK] Request data: {payload}", flush=True)

    if is_invalid(payload):
        response_text = '{"store": "South America", "location": "HotDog with mustard", "product": "Widget A", "quantity": "breathes", "price": "Worldwide", "customer": "Salsache", "date": "Robert Johnson", "discount": "1 cadillac", "tax_rate": -5, "subtotal": 100.00, "total": "one thousand three hundred"}'
        print(f"[MOCK] Returning invalid response (first attempt)", flush=True)
    elif is_retry_with_errors(payload):
        response_text = '{"store": "South America", "location": "HotDog with mustard", "product": "Widget A", "quantity": "breathes", "price": "Worldwide", "customer": "Salsache", "date": "Robert Johnson", "discount": "1 cadillac", "tax_rate": -5, "subtotal": 100.00, "total": "one thousand three hundred"}'
        print(f"[MOCK] Returning invalid response (retry with errors)", flush=True)
    else:
        response_text = '{"invoice_number": "INV-001", "total": 100.00}'
        print(f"[MOCK] Returning valid response", flush=True)

    return jsonify({
        'candidates': [{
            'content': {
                'parts': [{'text': response_text}]
            }
        }],
        'usageMetadata': {
            'promptTokenCount': 100,
            'candidatesTokenCount': 50
        }
    })


@app.route('/health', methods=['GET'])
def health():
    """Health check endpoint."""
    return jsonify({'status': 'ok'})


if __name__ == '__main__':
    # Run on port 5000 - mitmproxy will redirect HTTPS requests here
    app.run(host='0.0.0.0', port=5000, debug=True)
