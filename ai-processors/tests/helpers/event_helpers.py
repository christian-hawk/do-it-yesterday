def create_llm_event(job_id: str, schema: dict):
    return {
        "jobId": job_id,
        "schema": schema,
        "ocrResult": {"s3_raw_result_key": "ocr-results/test-001/raw.json"},
        "fileTypeDetection": {"inputType": "PDF"}
    }

