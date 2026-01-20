import os
import json

from pydantic import BaseModel
from src.shared.services.s3_service import S3Service
from .xls_markdown_utils import (
    extract_pre_header,
    read_excel_file,
    get_first_sheet_dataframe,
    detect_header_row,
    read_dataframe_with_header,
    dataframe_to_markdown_table,
    build_markdown_result
)

BUCKET_NAME = os.getenv('BUCKET_NAME')
ENDPOINT_URL = os.environ.get('AWS_ENDPOINT_URL')

class Xls2MarkdownResponse(BaseModel):
    s3_markdown_key: str


def lambda_handler(event, context):
    s3_service = S3Service(endpoint_url=ENDPOINT_URL)
    job_id = event['jobId']
    input_file_url = event['fileUrl']
    bucket, key = input_file_url.removeprefix("s3://").split("/", 1)
    file_bytes = s3_service.download(bucket, key, as_bytes=True)
    excel_file = read_excel_file(file_bytes)
    df_raw = get_first_sheet_dataframe(excel_file)
    header_row = detect_header_row(df_raw)

    sheet_name = excel_file.sheet_names[0]
    df = read_dataframe_with_header(excel_file, sheet_name, header_row)

    pre_header_df = extract_pre_header(df_raw, header_row)
    markdown_pre_header = dataframe_to_markdown_table(pre_header_df)
    markdown_table = dataframe_to_markdown_table(df)
    markdown_result = build_markdown_result(markdown_pre_header, markdown_table)

    xls_2_markdown_data = {
            'JobStatus': 'SUCCEEDED',
            'data': markdown_result
    }

    s3_key = f"xls2md/{job_id}/result.json"
    s3_service.upload(BUCKET_NAME, s3_key, json.dumps(xls_2_markdown_data))

    response = Xls2MarkdownResponse(
        s3_markdown_key=s3_key
    )
    return response.model_dump()
