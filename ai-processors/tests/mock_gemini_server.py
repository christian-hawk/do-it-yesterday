#!/usr/bin/env python3
"""Mock Gemini API server for integration tests."""

from flask import Flask, request, jsonify

app = Flask(__name__)


@app.route('/v1beta/models/<path:model>', methods=['POST'])
def mock_gemini(model):
    """Mock Gemini API endpoint."""
    print(f"[MOCK] Received POST request for model: {model}", flush=True)
    print(f"[MOCK] Request data: {request.get_json()}", flush=True)
    return jsonify({
        'candidates': [{
            'content': {
                'parts': [{'text': '{"invoice_number": "INV-001", "total": 100.00}'}]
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
