import os
import json

from pydantic import BaseModel
from src.shared.services.s3_service import S3Service
from .xls_markdown_utils import (
    read_excel_file,
    get_first_sheet_dataframe,
    detect_header_row,
    read_dataframe_with_header,
    extract_metadata,
    build_markdown_header,
    dataframe_to_markdown_table,
    build_markdown_result
)

BUCKET_NAME = os.getenv('BUCKET_NAME')

class Xls2MarkdownResponse(BaseModel):
    metadata: dict
    s3_markdown_key: str


def lambda_handler(event, context):
    s3_service = S3Service()
    job_id = event['jobId']
    input_file_url = event['fileUrl']
    bucket, key = input_file_url.removeprefix("s3://").split("/", 1)
    file_bytes = s3_service.download(bucket, key, as_bytes=True)
    excel_file = read_excel_file(file_bytes)
    df_raw = get_first_sheet_dataframe(excel_file)
    header_row = detect_header_row(df_raw)

    sheet_name = excel_file.sheet_names[0]
    df = read_dataframe_with_header(excel_file, sheet_name, header_row)

    metadata = extract_metadata(df_raw)
    markdown_header = build_markdown_header(metadata)
    markdown_table = dataframe_to_markdown_table(df)
    markdown_result = build_markdown_result(markdown_header, markdown_table)

    xls_2_markdown_data = {
            'JobStatus': 'SUCCEEDED',
            'DocumentMetadata': metadata,
            'markdown_text': markdown_result
    }

    s3_key = f"xls2md/{job_id}/result.json"
    s3_service.upload(BUCKET_NAME, s3_key, json.dumps(xls_2_markdown_data))

    response = Xls2MarkdownResponse(
        metadata=metadata,
        s3_markdown_key=s3_key
    )
    return response.model_dump()
