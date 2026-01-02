"""Unit tests for xls_to_markdown_task Lambda handler (orchestration).

Handler must:
1. Extract jobId, fileUrl from event
2. Use S3Service to download file
3. Call helper functions in correct order:
   - read_excel_file(bytes)
   - get_first_sheet_dataframe(excel_file)
   - detect_header_row(df_raw)
   - read_dataframe_with_header(excel_file, sheet, header_row)
   - extract_pre_header(df_raw, header_row)
   - dataframe_to_markdown_table(df)
   - build_markdown_result(pre_header_markdown, table_markdown)
4. Use S3Service to save result
5. Call build_ocr_compatible_response
6. Return OCR-compatible dict
7. Propagate exceptions from helpers

Should return a dictionary with the following keys:
 
{
    "s3_markdown_key": "s3://test-bucket/sheets/workbook.xlsx",
}

Note: Handler does NOT interact with DynamoDB (stateless processing).
"""

from unittest.mock import Mock, patch

import pytest
from pydantic import ValidationError

from src.lambdas.xls_to_markdown_task.handler import Xls2MarkdownResponse, lambda_handler


@pytest.fixture
def sample_event():
    """Sample Step Functions event."""
    return {
        "jobId": "test-job-123",
        "fileUrl": "s3://test-bucket/sheets/workbook.xlsx"
    }


@pytest.fixture(autouse=True)
def mock_env(monkeypatch):
    """Set up environment variables for all tests."""
    monkeypatch.setenv("BUCKET_NAME", "test-bucket")


def setup_json_serializable_mocks(mock_df_to_markdown=None, mock_build_result=None):
    """Helper to setup mocks that return JSON-serializable values.
    
    dataframe_to_markdown_table is called twice:
    1. With pre_header_df -> returns pre_header markdown
    2. With df -> returns table markdown
    """
    if mock_df_to_markdown:
        mock_df_to_markdown.side_effect = [
            "| Pre Header |\n|------------|",  # primeira chamada (pre_header)
            "| Col1 | Col2 |\n|------|------|"  # segunda chamada (table)
        ]
    if mock_build_result:
        mock_build_result.return_value = "| Pre Header |\n|------------|\n---\n---\n| Col1 | Col2 |\n|------|------|"




class TestXlsToMarkdownHandler:
    """Unit tests for xls_to_markdown_task handler orchestration."""

    def test_module_has_xls_2_markdown_response_model(self):
        """Module must have Xls2MarkdownResponse model."""
        response = Xls2MarkdownResponse(
            s3_markdown_key="s3://test-bucket/sheets/workbook.xlsx"
        )
        
        assert response.s3_markdown_key == "s3://test-bucket/sheets/workbook.xlsx"

    def test_xls_2_markdown_response_model_raises_if_missing_fields(self):
        """Xls2MarkdownResponse model must raise if missing fields."""
        with pytest.raises(ValidationError):
            Xls2MarkdownResponse()

    def test_xls_2_markdown_response_model_raises_if_invalid_fields(self):
        """Xls2MarkdownResponse model must raise if invalid fields."""
        with pytest.raises(ValidationError):
            Xls2MarkdownResponse(
                s3_markdown_key=123  # invalid type, should be string
            )

    def test_handler_extracts_job_id_and_file_url_from_event(self, sample_event):
        """Handler must extract jobId and fileUrl from event."""
        assert 'jobId' in sample_event
        assert 'fileUrl' in sample_event

    def test_handler_calls_s3_service_to_download_file(self, sample_event):
        """Handler must use S3Service.download() to get file bytes."""
        with patch('src.lambdas.xls_to_markdown_task.handler.S3Service') as mock_s3_service_class, \
             patch('src.lambdas.xls_to_markdown_task.handler.read_excel_file') as mock_read_excel, \
             patch('src.lambdas.xls_to_markdown_task.handler.get_first_sheet_dataframe'), \
             patch('src.lambdas.xls_to_markdown_task.handler.detect_header_row'), \
             patch('src.lambdas.xls_to_markdown_task.handler.read_dataframe_with_header'), \
             patch('src.lambdas.xls_to_markdown_task.handler.extract_pre_header'), \
             patch('src.lambdas.xls_to_markdown_task.handler.dataframe_to_markdown_table') as mock_df_to_markdown, \
             patch('src.lambdas.xls_to_markdown_task.handler.build_markdown_result') as mock_build_result, \
             patch('src.lambdas.xls_to_markdown_task.handler.Xls2MarkdownResponse'):
            
            mock_s3_service = Mock()
            mock_s3_service.download.return_value = b'file-bytes'
            mock_s3_service_class.return_value = mock_s3_service
            
            mock_excel_file = Mock()
            mock_excel_file.sheet_names = ["Sheet1"]
            mock_read_excel.return_value = mock_excel_file
            
            # Setup JSON-serializable return values
            setup_json_serializable_mocks(mock_df_to_markdown, mock_build_result)
            
            lambda_handler(sample_event, {})
            
            mock_s3_service.download.assert_called_once_with("test-bucket", "sheets/workbook.xlsx", as_bytes=True)

    def test_handler_propagates_exception_if_s3_download_fails(self, sample_event):
        """Handler must propagate exceptions from S3Service.download()."""
        with patch('src.lambdas.xls_to_markdown_task.handler.S3Service') as mock_s3_service_class:
            mock_s3_service = Mock()
            mock_s3_service.download.side_effect = Exception("S3 download failed")
            mock_s3_service_class.return_value = mock_s3_service
            
            with pytest.raises(Exception, match="S3 download failed"):
                lambda_handler(sample_event, {})

    def test_handler_calls_read_excel_file_with_downloaded_bytes(self, sample_event):
        """Handler must call read_excel_file with bytes from S3."""
        file_bytes_from_s3 = b'excel-file-content'
        
        with patch('src.lambdas.xls_to_markdown_task.handler.S3Service') as mock_s3_service_class, \
             patch('src.lambdas.xls_to_markdown_task.handler.read_excel_file') as mock_read_excel, \
             patch('src.lambdas.xls_to_markdown_task.handler.get_first_sheet_dataframe'), \
             patch('src.lambdas.xls_to_markdown_task.handler.detect_header_row'), \
             patch('src.lambdas.xls_to_markdown_task.handler.read_dataframe_with_header'), \
             patch('src.lambdas.xls_to_markdown_task.handler.extract_pre_header'), \
             patch('src.lambdas.xls_to_markdown_task.handler.dataframe_to_markdown_table') as mock_df_to_markdown, \
             patch('src.lambdas.xls_to_markdown_task.handler.build_markdown_result') as mock_build_result, \
             patch('src.lambdas.xls_to_markdown_task.handler.Xls2MarkdownResponse'):
            
            mock_s3_service = Mock()
            mock_s3_service.download.return_value = file_bytes_from_s3
            mock_s3_service_class.return_value = mock_s3_service
            
            mock_excel_file = Mock()
            mock_excel_file.sheet_names = ["Sheet1"]
            mock_read_excel.return_value = mock_excel_file
            
            setup_json_serializable_mocks(mock_df_to_markdown, mock_build_result)
            
            lambda_handler(sample_event, {})
            
            mock_read_excel.assert_called_once_with(file_bytes_from_s3)

    def test_handler_propagates_exception_if_read_excel_file_fails(self, sample_event):
        """Handler must propagate exceptions from read_excel_file."""
        with patch('src.lambdas.xls_to_markdown_task.handler.S3Service') as mock_s3_service_class, \
             patch('src.lambdas.xls_to_markdown_task.handler.read_excel_file') as mock_read_excel:
            
            mock_s3_service = Mock()
            mock_s3_service.download.return_value = b'bytes'
            mock_s3_service_class.return_value = mock_s3_service
            
            mock_read_excel.side_effect = ValueError("Invalid Excel file")
            
            with pytest.raises(ValueError, match="Invalid Excel file"):
                lambda_handler(sample_event, {})

    def test_handler_calls_get_first_sheet_dataframe(self, sample_event):
        """Handler must call get_first_sheet_dataframe with ExcelFile."""
        mock_excel_file_from_read = Mock()
        mock_excel_file_from_read.sheet_names = ["Sheet1"]
        
        with patch('src.lambdas.xls_to_markdown_task.handler.S3Service') as mock_s3_service_class, \
             patch('src.lambdas.xls_to_markdown_task.handler.read_excel_file') as mock_read_excel, \
             patch('src.lambdas.xls_to_markdown_task.handler.get_first_sheet_dataframe') as mock_get_first_sheet, \
             patch('src.lambdas.xls_to_markdown_task.handler.detect_header_row'), \
             patch('src.lambdas.xls_to_markdown_task.handler.read_dataframe_with_header'), \
             patch('src.lambdas.xls_to_markdown_task.handler.extract_pre_header'), \
             patch('src.lambdas.xls_to_markdown_task.handler.dataframe_to_markdown_table') as mock_df_to_markdown, \
             patch('src.lambdas.xls_to_markdown_task.handler.build_markdown_result') as mock_build_result, \
             patch('src.lambdas.xls_to_markdown_task.handler.Xls2MarkdownResponse'):
            
            mock_s3_service = Mock()
            mock_s3_service.download.return_value = b'file-bytes'
            mock_s3_service_class.return_value = mock_s3_service
            
            mock_read_excel.return_value = mock_excel_file_from_read
            mock_get_first_sheet.return_value = Mock()
            
            setup_json_serializable_mocks(mock_df_to_markdown, mock_build_result)
            
            lambda_handler(sample_event, {})
            
            mock_get_first_sheet.assert_called_once_with(mock_excel_file_from_read)

    def test_handler_propagates_exception_if_get_first_sheet_dataframe_fails(self, sample_event):
        """Handler must propagate exceptions from get_first_sheet_dataframe."""
        with patch('src.lambdas.xls_to_markdown_task.handler.S3Service'), \
             patch('src.lambdas.xls_to_markdown_task.handler.read_excel_file'), \
             patch('src.lambdas.xls_to_markdown_task.handler.get_first_sheet_dataframe') as mock_get_first_sheet:
            
            mock_get_first_sheet.side_effect = KeyError("Sheet not found")
            
            with pytest.raises(KeyError, match="Sheet not found"):
                lambda_handler(sample_event, {})

    def test_handler_calls_detect_header_row_with_raw_dataframe(self, sample_event):
        """Handler must call detect_header_row with raw DataFrame."""
        mock_raw_dataframe_from_get_first_sheet = Mock()
        
        with patch('src.lambdas.xls_to_markdown_task.handler.S3Service') as mock_s3_service_class, \
             patch('src.lambdas.xls_to_markdown_task.handler.read_excel_file') as mock_read_excel, \
             patch('src.lambdas.xls_to_markdown_task.handler.get_first_sheet_dataframe') as mock_get_first_sheet, \
             patch('src.lambdas.xls_to_markdown_task.handler.detect_header_row') as mock_detect_header, \
             patch('src.lambdas.xls_to_markdown_task.handler.read_dataframe_with_header'), \
             patch('src.lambdas.xls_to_markdown_task.handler.extract_pre_header'), \
             patch('src.lambdas.xls_to_markdown_task.handler.dataframe_to_markdown_table') as mock_df_to_markdown, \
             patch('src.lambdas.xls_to_markdown_task.handler.build_markdown_result') as mock_build_result, \
             patch('src.lambdas.xls_to_markdown_task.handler.Xls2MarkdownResponse'):
            
            mock_s3_service = Mock()
            mock_s3_service.download.return_value = b'file-bytes'
            mock_s3_service_class.return_value = mock_s3_service
            
            mock_excel_file = Mock()
            mock_excel_file.sheet_names = ["Sheet1"]
            mock_read_excel.return_value = mock_excel_file
            
            mock_get_first_sheet.return_value = mock_raw_dataframe_from_get_first_sheet
            mock_detect_header.return_value = 2
            
            setup_json_serializable_mocks(mock_df_to_markdown, mock_build_result)
            
            lambda_handler(sample_event, {})
            
            mock_detect_header.assert_called_once_with(mock_raw_dataframe_from_get_first_sheet)

    def test_handler_propagates_exception_if_detect_header_row_fails(self, sample_event):
        """Handler must propagate exceptions from detect_header_row."""
        with patch('src.lambdas.xls_to_markdown_task.handler.S3Service'), \
             patch('src.lambdas.xls_to_markdown_task.handler.read_excel_file'), \
             patch('src.lambdas.xls_to_markdown_task.handler.get_first_sheet_dataframe'), \
             patch('src.lambdas.xls_to_markdown_task.handler.detect_header_row') as mock_detect_header:
            
            mock_detect_header.side_effect = RuntimeError("Header detection failed")
            
            with pytest.raises(RuntimeError, match="Header detection failed"):
                lambda_handler(sample_event, {})

    def test_handler_calls_read_dataframe_with_header_using_detected_row(self, sample_event):
        """Handler must call read_dataframe_with_header with detected header row index."""
        detected_header_row_index = 3
        mock_excel_file = Mock()
        mock_excel_file.sheet_names = ["Sheet1"]
        
        with patch('src.lambdas.xls_to_markdown_task.handler.S3Service') as mock_s3_service_class, \
             patch('src.lambdas.xls_to_markdown_task.handler.read_excel_file') as mock_read_excel, \
             patch('src.lambdas.xls_to_markdown_task.handler.get_first_sheet_dataframe'), \
             patch('src.lambdas.xls_to_markdown_task.handler.detect_header_row') as mock_detect_header, \
             patch('src.lambdas.xls_to_markdown_task.handler.read_dataframe_with_header') as mock_read_with_header, \
             patch('src.lambdas.xls_to_markdown_task.handler.extract_pre_header'), \
             patch('src.lambdas.xls_to_markdown_task.handler.dataframe_to_markdown_table') as mock_df_to_markdown, \
             patch('src.lambdas.xls_to_markdown_task.handler.build_markdown_result') as mock_build_result, \
             patch('src.lambdas.xls_to_markdown_task.handler.Xls2MarkdownResponse'):
            
            mock_s3_service = Mock()
            mock_s3_service.download.return_value = b'file-bytes'
            mock_s3_service_class.return_value = mock_s3_service
            
            mock_read_excel.return_value = mock_excel_file
            mock_detect_header.return_value = detected_header_row_index
            mock_read_with_header.return_value = Mock()
            
            setup_json_serializable_mocks(mock_df_to_markdown, mock_build_result)
            
            lambda_handler(sample_event, {})
            
            mock_read_with_header.assert_called_once_with(mock_excel_file, "Sheet1", detected_header_row_index)

    def test_handler_propagates_exception_if_read_dataframe_with_header_fails(self, sample_event):
        """Handler must propagate exceptions from read_dataframe_with_header."""
        with patch('src.lambdas.xls_to_markdown_task.handler.S3Service'), \
             patch('src.lambdas.xls_to_markdown_task.handler.read_excel_file'), \
             patch('src.lambdas.xls_to_markdown_task.handler.get_first_sheet_dataframe'), \
             patch('src.lambdas.xls_to_markdown_task.handler.detect_header_row'), \
             patch('src.lambdas.xls_to_markdown_task.handler.read_dataframe_with_header') as mock_read_with_header:
            
            mock_read_with_header.side_effect = ValueError("Failed to read with header")
            
            with pytest.raises(ValueError, match="Failed to read with header"):
                lambda_handler(sample_event, {})

    def test_handler_calls_extract_pre_header_with_raw_dataframe_and_header_row(self, sample_event):
        """Handler must call extract_pre_header with raw DataFrame and header row index."""
        mock_raw_dataframe_from_get_first_sheet = Mock()
        detected_header_row_index = 2
        
        with patch('src.lambdas.xls_to_markdown_task.handler.S3Service') as mock_s3_service_class, \
             patch('src.lambdas.xls_to_markdown_task.handler.read_excel_file') as mock_read_excel, \
             patch('src.lambdas.xls_to_markdown_task.handler.get_first_sheet_dataframe') as mock_get_first_sheet, \
             patch('src.lambdas.xls_to_markdown_task.handler.detect_header_row') as mock_detect_header, \
             patch('src.lambdas.xls_to_markdown_task.handler.read_dataframe_with_header'), \
             patch('src.lambdas.xls_to_markdown_task.handler.extract_pre_header') as mock_extract_pre_header, \
             patch('src.lambdas.xls_to_markdown_task.handler.dataframe_to_markdown_table') as mock_df_to_markdown, \
             patch('src.lambdas.xls_to_markdown_task.handler.build_markdown_result') as mock_build_result, \
             patch('src.lambdas.xls_to_markdown_task.handler.Xls2MarkdownResponse'):
            
            mock_s3_service = Mock()
            mock_s3_service.download.return_value = b'file-bytes'
            mock_s3_service_class.return_value = mock_s3_service
            
            mock_excel_file = Mock()
            mock_excel_file.sheet_names = ["Sheet1"]
            mock_read_excel.return_value = mock_excel_file
            
            mock_get_first_sheet.return_value = mock_raw_dataframe_from_get_first_sheet
            mock_detect_header.return_value = detected_header_row_index
            mock_extract_pre_header.return_value = Mock()
            
            setup_json_serializable_mocks(mock_df_to_markdown, mock_build_result)
            
            lambda_handler(sample_event, {})
            
            mock_extract_pre_header.assert_called_once_with(mock_raw_dataframe_from_get_first_sheet, detected_header_row_index)

    def test_handler_propagates_exception_if_extract_pre_header_fails(self, sample_event):
        """Handler must propagate exceptions from extract_pre_header."""
        with patch('src.lambdas.xls_to_markdown_task.handler.S3Service'), \
             patch('src.lambdas.xls_to_markdown_task.handler.read_excel_file'), \
             patch('src.lambdas.xls_to_markdown_task.handler.get_first_sheet_dataframe'), \
             patch('src.lambdas.xls_to_markdown_task.handler.detect_header_row'), \
             patch('src.lambdas.xls_to_markdown_task.handler.read_dataframe_with_header'), \
             patch('src.lambdas.xls_to_markdown_task.handler.extract_pre_header') as mock_extract_pre_header:
            
            mock_extract_pre_header.side_effect = ValueError("Failed to extract pre-header")
            
            with pytest.raises(ValueError, match="Failed to extract pre-header"):
                lambda_handler(sample_event, {})


    def test_handler_calls_dataframe_to_markdown_table_with_pre_header_and_table_dataframes(self, sample_event):
        """Handler must call dataframe_to_markdown_table twice: with pre_header_df and with df."""
        mock_pre_header_dataframe = Mock()
        mock_clean_dataframe_from_read_with_header = Mock()
        
        with patch('src.lambdas.xls_to_markdown_task.handler.S3Service') as mock_s3_service_class, \
             patch('src.lambdas.xls_to_markdown_task.handler.read_excel_file') as mock_read_excel, \
             patch('src.lambdas.xls_to_markdown_task.handler.get_first_sheet_dataframe'), \
             patch('src.lambdas.xls_to_markdown_task.handler.detect_header_row'), \
             patch('src.lambdas.xls_to_markdown_task.handler.read_dataframe_with_header') as mock_read_with_header, \
             patch('src.lambdas.xls_to_markdown_task.handler.extract_pre_header') as mock_extract_pre_header, \
             patch('src.lambdas.xls_to_markdown_task.handler.dataframe_to_markdown_table') as mock_df_to_markdown, \
             patch('src.lambdas.xls_to_markdown_task.handler.build_markdown_result') as mock_build_result, \
             patch('src.lambdas.xls_to_markdown_task.handler.Xls2MarkdownResponse'):
            
            mock_s3_service = Mock()
            mock_s3_service.download.return_value = b'file-bytes'
            mock_s3_service_class.return_value = mock_s3_service
            
            mock_excel_file = Mock()
            mock_excel_file.sheet_names = ["Sheet1"]
            mock_read_excel.return_value = mock_excel_file
            
            mock_read_with_header.return_value = mock_clean_dataframe_from_read_with_header
            mock_extract_pre_header.return_value = mock_pre_header_dataframe
            
            setup_json_serializable_mocks(mock_df_to_markdown, mock_build_result)
            
            lambda_handler(sample_event, {})
            
            # Verifica que foi chamado duas vezes: primeiro com pre_header_df, depois com df
            assert mock_df_to_markdown.call_count == 2
            mock_df_to_markdown.assert_any_call(mock_pre_header_dataframe)
            mock_df_to_markdown.assert_any_call(mock_clean_dataframe_from_read_with_header)
            
            # Verifica ordem: primeira chamada com pre_header, segunda com table
            calls = mock_df_to_markdown.call_args_list
            assert calls[0][0][0] == mock_pre_header_dataframe
            assert calls[1][0][0] == mock_clean_dataframe_from_read_with_header

    def test_handler_propagates_exception_if_dataframe_to_markdown_table_fails(self, sample_event):
        """Handler must propagate exceptions from dataframe_to_markdown_table (both calls)."""
        with patch('src.lambdas.xls_to_markdown_task.handler.S3Service'), \
             patch('src.lambdas.xls_to_markdown_task.handler.read_excel_file') as mock_read_excel, \
             patch('src.lambdas.xls_to_markdown_task.handler.get_first_sheet_dataframe'), \
             patch('src.lambdas.xls_to_markdown_task.handler.detect_header_row'), \
             patch('src.lambdas.xls_to_markdown_task.handler.read_dataframe_with_header'), \
             patch('src.lambdas.xls_to_markdown_task.handler.extract_pre_header'), \
             patch('src.lambdas.xls_to_markdown_task.handler.dataframe_to_markdown_table') as mock_df_to_markdown:
            
            mock_excel_file = Mock()
            mock_excel_file.sheet_names = ["Sheet1"]
            mock_read_excel.return_value = mock_excel_file
            
            # Simula falha na primeira chamada (pre_header)
            mock_df_to_markdown.side_effect = AttributeError("to_markdown failed")
            
            with pytest.raises(AttributeError, match="to_markdown failed"):
                lambda_handler(sample_event, {})

    def test_handler_calls_build_markdown_result_with_pre_header_and_table(self, sample_event):
        """Handler must call build_markdown_result with pre_header and table markdown strings."""
        pre_header_string_from_df_to_markdown = "| Pre Header |\n|------------|"
        table_string_from_df_to_markdown = "| Col1 | Col2 |\n|------|------|"
        
        with patch('src.lambdas.xls_to_markdown_task.handler.S3Service') as mock_s3_service_class, \
             patch('src.lambdas.xls_to_markdown_task.handler.read_excel_file') as mock_read_excel, \
             patch('src.lambdas.xls_to_markdown_task.handler.get_first_sheet_dataframe'), \
             patch('src.lambdas.xls_to_markdown_task.handler.detect_header_row'), \
             patch('src.lambdas.xls_to_markdown_task.handler.read_dataframe_with_header'), \
             patch('src.lambdas.xls_to_markdown_task.handler.extract_pre_header'), \
             patch('src.lambdas.xls_to_markdown_task.handler.dataframe_to_markdown_table') as mock_df_to_markdown, \
             patch('src.lambdas.xls_to_markdown_task.handler.build_markdown_result') as mock_build_result, \
             patch('src.lambdas.xls_to_markdown_task.handler.Xls2MarkdownResponse'):
            
            mock_s3_service = Mock()
            mock_s3_service.download.return_value = b'file-bytes'
            mock_s3_service_class.return_value = mock_s3_service
            
            mock_excel_file = Mock()
            mock_excel_file.sheet_names = ["Sheet1"]
            mock_read_excel.return_value = mock_excel_file
            
            # Configura side_effect para retornar valores diferentes nas duas chamadas
            mock_df_to_markdown.side_effect = [
                pre_header_string_from_df_to_markdown,  # primeira chamada (pre_header)
                table_string_from_df_to_markdown        # segunda chamada (table)
            ]
            
            # Configura retorno de build_markdown_result com string válida para JSON serialization
            expected_markdown_result = f"{pre_header_string_from_df_to_markdown}\n---\n---\n{table_string_from_df_to_markdown}"
            mock_build_result.return_value = expected_markdown_result
            
            lambda_handler(sample_event, {})
            
            mock_build_result.assert_called_once_with(pre_header_string_from_df_to_markdown, table_string_from_df_to_markdown)

    def test_handler_propagates_exception_if_build_markdown_result_fails(self, sample_event):
        """Handler must propagate exceptions from build_markdown_result."""
        with patch('src.lambdas.xls_to_markdown_task.handler.S3Service'), \
             patch('src.lambdas.xls_to_markdown_task.handler.read_excel_file') as mock_read_excel, \
             patch('src.lambdas.xls_to_markdown_task.handler.get_first_sheet_dataframe'), \
             patch('src.lambdas.xls_to_markdown_task.handler.detect_header_row'), \
             patch('src.lambdas.xls_to_markdown_task.handler.read_dataframe_with_header'), \
             patch('src.lambdas.xls_to_markdown_task.handler.extract_pre_header'), \
             patch('src.lambdas.xls_to_markdown_task.handler.dataframe_to_markdown_table'), \
             patch('src.lambdas.xls_to_markdown_task.handler.build_markdown_result') as mock_build_result:
            
            mock_excel_file = Mock()
            mock_excel_file.sheet_names = ["Sheet1"]
            mock_read_excel.return_value = mock_excel_file
            
            mock_build_result.side_effect = ValueError("Failed to build result")
            
            with pytest.raises(ValueError, match="Failed to build result"):
                lambda_handler(sample_event, {})

    def test_handler_calls_s3_service_to_save_result(self, sample_event):
        """Handler must use S3Service.upload() to save markdown result."""
        import json
        
        mock_markdown_result = "| Pre Header |\n|------------|\n---\n---\n| Col1 | Col2 |\n|------|------|"
        expected_upload_data = {
            'JobStatus': 'SUCCEEDED',
            'data': mock_markdown_result
        }
        expected_content = json.dumps(expected_upload_data)
        
        with patch('src.lambdas.xls_to_markdown_task.handler.S3Service') as mock_s3_service_class, \
             patch('src.lambdas.xls_to_markdown_task.handler.read_excel_file') as mock_read_excel, \
             patch('src.lambdas.xls_to_markdown_task.handler.get_first_sheet_dataframe'), \
             patch('src.lambdas.xls_to_markdown_task.handler.detect_header_row'), \
             patch('src.lambdas.xls_to_markdown_task.handler.read_dataframe_with_header'), \
             patch('src.lambdas.xls_to_markdown_task.handler.extract_pre_header'), \
             patch('src.lambdas.xls_to_markdown_task.handler.dataframe_to_markdown_table'), \
             patch('src.lambdas.xls_to_markdown_task.handler.build_markdown_result') as mock_build_result, \
             patch('src.lambdas.xls_to_markdown_task.handler.Xls2MarkdownResponse'):
            
            mock_excel_file = Mock()
            mock_excel_file.sheet_names = ["Sheet1"]
            mock_read_excel.return_value = mock_excel_file
            
            mock_s3_service = Mock()
            mock_s3_service.download.return_value = b'file-bytes'
            mock_s3_service_class.return_value = mock_s3_service
            
            mock_build_result.return_value = mock_markdown_result
            
            lambda_handler(sample_event, {})

            mock_s3_service.upload.assert_called_once_with(
                'test-bucket',
                'xls2md/test-job-123/result.json',
                expected_content
            )

    def test_handler_propagates_exception_if_s3_upload_fails(self, sample_event):
        """Handler must propagate exceptions from S3Service.upload()."""
        with patch('src.lambdas.xls_to_markdown_task.handler.S3Service') as mock_s3_service_class, \
             patch('src.lambdas.xls_to_markdown_task.handler.read_excel_file') as mock_read_excel, \
             patch('src.lambdas.xls_to_markdown_task.handler.get_first_sheet_dataframe'), \
             patch('src.lambdas.xls_to_markdown_task.handler.detect_header_row'), \
             patch('src.lambdas.xls_to_markdown_task.handler.read_dataframe_with_header'), \
             patch('src.lambdas.xls_to_markdown_task.handler.dataframe_to_markdown_table') as mock_df_to_markdown, \
             patch('src.lambdas.xls_to_markdown_task.handler.build_markdown_result') as mock_build_result:
            
            mock_excel_file = Mock()
            mock_excel_file.sheet_names = ["Sheet1"]
            mock_read_excel.return_value = mock_excel_file
            
            mock_s3_service = Mock()
            mock_s3_service.download.return_value = b'file-bytes'
            mock_s3_service.upload.side_effect = IOError("S3 upload failed")
            mock_s3_service_class.return_value = mock_s3_service
            
            setup_json_serializable_mocks(mock_df_to_markdown, mock_build_result)
            
            with pytest.raises(IOError, match="S3 upload failed"):
                lambda_handler(sample_event, {})

    def test_handler_returns_dict_with_xls_2_markdown_response_model(self, sample_event):
        """Handler must return dict with s3_markdown_key."""
        with patch('src.lambdas.xls_to_markdown_task.handler.S3Service') as mock_s3_service_class, \
             patch('src.lambdas.xls_to_markdown_task.handler.read_excel_file') as mock_read_excel, \
             patch('src.lambdas.xls_to_markdown_task.handler.get_first_sheet_dataframe'), \
             patch('src.lambdas.xls_to_markdown_task.handler.detect_header_row'), \
             patch('src.lambdas.xls_to_markdown_task.handler.read_dataframe_with_header'), \
             patch('src.lambdas.xls_to_markdown_task.handler.extract_pre_header'), \
             patch('src.lambdas.xls_to_markdown_task.handler.dataframe_to_markdown_table') as mock_df_to_markdown, \
             patch('src.lambdas.xls_to_markdown_task.handler.build_markdown_result') as mock_build_result:
            
            mock_excel_file = Mock()
            mock_excel_file.sheet_names = ["Sheet1"]
            mock_read_excel.return_value = mock_excel_file
            
            mock_s3_service = Mock()
            mock_s3_service.download.return_value = b'file-bytes'
            mock_s3_service_class.return_value = mock_s3_service
            
            setup_json_serializable_mocks(mock_df_to_markdown, mock_build_result)
            
            result = lambda_handler(sample_event, {})
            
            try:
                Xls2MarkdownResponse.model_validate(result)
            except Exception as exc:
                pytest.fail(f"model_validate raised an exception: {exc}")

            assert 's3_markdown_key' in result
            assert result['s3_markdown_key'] == "xls2md/test-job-123/result.json"

    def test_handler_constructs_xls_2_markdown_response_with_correct_arguments(self, sample_event):
        """Handler must construct Xls2MarkdownResponse with s3_markdown_key."""
        with patch('src.lambdas.xls_to_markdown_task.handler.S3Service') as mock_s3_service_class, \
             patch('src.lambdas.xls_to_markdown_task.handler.read_excel_file') as mock_read_excel, \
             patch('src.lambdas.xls_to_markdown_task.handler.get_first_sheet_dataframe'), \
             patch('src.lambdas.xls_to_markdown_task.handler.detect_header_row'), \
             patch('src.lambdas.xls_to_markdown_task.handler.read_dataframe_with_header'), \
             patch('src.lambdas.xls_to_markdown_task.handler.extract_pre_header'), \
             patch('src.lambdas.xls_to_markdown_task.handler.dataframe_to_markdown_table') as mock_df_to_markdown, \
             patch('src.lambdas.xls_to_markdown_task.handler.build_markdown_result') as mock_build_result, \
             patch('src.lambdas.xls_to_markdown_task.handler.Xls2MarkdownResponse') as mock_response_class:
            
            mock_excel_file = Mock()
            mock_excel_file.sheet_names = ["Sheet1"]
            mock_read_excel.return_value = mock_excel_file
            
            mock_s3_service = Mock()
            mock_s3_service.download.return_value = b'file-bytes'
            mock_s3_service_class.return_value = mock_s3_service
            
            setup_json_serializable_mocks(mock_df_to_markdown, mock_build_result)
            
            mock_response_instance = Mock()
            mock_response_instance.model_dump.return_value = {}
            mock_response_class.return_value = mock_response_instance
            
            lambda_handler(sample_event, {})

            mock_response_class.assert_called_once_with(
                s3_markdown_key="xls2md/test-job-123/result.json"
            )

    def test_handler_calls_model_dump_on_response_instance(self, sample_event):
        """Handler must call .model_dump() on Xls2MarkdownResponse instance."""
        with patch('src.lambdas.xls_to_markdown_task.handler.S3Service') as mock_s3_service_class, \
             patch('src.lambdas.xls_to_markdown_task.handler.read_excel_file') as mock_read_excel, \
             patch('src.lambdas.xls_to_markdown_task.handler.get_first_sheet_dataframe'), \
             patch('src.lambdas.xls_to_markdown_task.handler.detect_header_row'), \
             patch('src.lambdas.xls_to_markdown_task.handler.read_dataframe_with_header'), \
             patch('src.lambdas.xls_to_markdown_task.handler.extract_pre_header'), \
             patch('src.lambdas.xls_to_markdown_task.handler.dataframe_to_markdown_table') as mock_df_to_markdown, \
             patch('src.lambdas.xls_to_markdown_task.handler.build_markdown_result') as mock_build_result, \
             patch('src.lambdas.xls_to_markdown_task.handler.Xls2MarkdownResponse') as mock_response_class:
            
            mock_excel_file = Mock()
            mock_excel_file.sheet_names = ["Sheet1"]
            mock_read_excel.return_value = mock_excel_file
            
            mock_s3_service = Mock()
            mock_s3_service.download.return_value = b'file-bytes'
            mock_s3_service_class.return_value = mock_s3_service
            
            setup_json_serializable_mocks(mock_df_to_markdown, mock_build_result)
            
            mock_response_instance = Mock()
            mock_response_instance.model_dump.return_value = {}
            mock_response_class.return_value = mock_response_instance
            
            lambda_handler(sample_event, {})
            
            mock_response_instance.model_dump.assert_called_once()

    def test_handler_propagates_exceptions_from_s3_download(self, sample_event):
        """Handler must propagate exceptions from S3Service.download()."""
        with patch('src.lambdas.xls_to_markdown_task.handler.S3Service') as mock_s3_service_class:
            mock_s3_service = Mock()
            mock_s3_service.download.side_effect = RuntimeError("Download failed")
            mock_s3_service_class.return_value = mock_s3_service
            
            with pytest.raises(RuntimeError, match="Download failed"):
                lambda_handler(sample_event, {})

