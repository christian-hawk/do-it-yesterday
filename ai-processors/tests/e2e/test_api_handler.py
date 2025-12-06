"""
End-to-end tests for api-handler
"""

import requests

from .helpers import (
    API_BASE_URL,
    BUCKET_NAME,
    load_schema,
)


class TestApiErrorScenarios:
    """Test error handling and failure scenarios."""

    def test_missing_file_url_returns_400(self):
        """Test POST /jobs with missing fileUrl field."""
        schema = load_schema("invoice")
        response = requests.post(
            f"{API_BASE_URL}/jobs",
            json={"schema": schema},  # Missing fileUrl
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 400
        error = response.json()
        assert 'errorCode' in error
        assert error['errorCode'] == 'INVALID_REQUEST'

        print("✅ Missing fileUrl returns 400")

    def test_invalid_json_returns_400(self):
        """Test POST /jobs with invalid JSON."""
        response = requests.post(
            f"{API_BASE_URL}/jobs",
            data="invalid json{",
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 400

        print("✅ Invalid JSON returns 400")

    def test_non_existent_job_id_returns_404(self):
        """Test GET /jobs/{jobId} with non-existent jobId."""
        fake_job_id = "nonexistent123456789"
        response = requests.get(f"{API_BASE_URL}/jobs/{fake_job_id}")
        assert response.status_code == 404
        error = response.json()
        assert 'errorCode' in error
        assert error['errorCode'] == 'JOB_NOT_FOUND'

        print("✅ Non-existent jobId returns 404")

    def test_malformed_schema_returns_400(self):
        """Test job with malformed schema (not a dict)."""
        response = requests.post(
            f"{API_BASE_URL}/jobs",
            json={"fileUrl": f"s3://{BUCKET_NAME}/test-docs/invoice.pdf", "schema": "invalid"},
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 400
        error = response.json()
        assert 'INVALID_REQUEST' in error['errorCode']

        print("✅ Malformed schema returns 400")
