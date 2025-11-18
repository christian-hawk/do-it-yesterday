"""Unit tests for file type utility functions.

These tests define the contract for:
- infer_file_type_from_extension(filename)
- is_pdf_mime_type(file_bytes)
- is_xls_mime_type(file_bytes)
- is_xlsx_mime_type(file_bytes)

The implementation will live in a dedicated utility module and be used by
higher-level components (e.g., api_handler) via an adapter.
"""

import io
import zipfile
from unittest.mock import Mock, patch
import pytest

from src.shared.models.enums import DocumentInputType
from src.lambdas.api_handler.file_type_utils import (
    infer_file_type_from_extension,
    is_pdf_mime_type,
    is_xls_mime_type,
    is_xlsx_mime_type,
    is_zip_mime_type,
)

class TestFileTypeUtils():
    def test_is_xlsx_mime_type_uses_bytesio(self):
        
        fake_xlsx_bytes = b"abc"
        mock_bytesio = Mock(return_value=Mock())
        
        with patch('src.lambdas.api_handler.file_type_utils.is_zip_mime_type', return_value=True), \
            patch('src.lambdas.api_handler.file_type_utils.BytesIO', mock_bytesio), \
                    patch('src.lambdas.api_handler.file_type_utils.ZipFile'):
                    is_xlsx_mime_type(fake_xlsx_bytes)
        
        mock_bytesio.assert_called_once_with(fake_xlsx_bytes)

    def test_is_xlsx_mime_type_returns_false_if_bytesio_throws_exception(self):
        fake_xlsx_bytes = b"abc"
        mock_bytesio = Mock(side_effect=Exception("Test exception"))

        with patch('src.lambdas.api_handler.file_type_utils.is_zip_mime_type', return_value=True), \
            patch('src.lambdas.api_handler.file_type_utils.BytesIO', mock_bytesio), \
                    patch('src.lambdas.api_handler.file_type_utils.ZipFile'):
                    assert is_xlsx_mime_type(fake_xlsx_bytes) is False


    def test_is_xlsx_mime_type_passes_bytesio_to_zipfile(self):
        """Verifica se o resultado de BytesIO é passado para ZipFile via context manager."""
        fake_xlsx_bytes = b"abc"
        mocked_buffer_response = Mock()
        
        with patch('src.lambdas.api_handler.file_type_utils.is_zip_mime_type', return_value=True), \
            patch('src.lambdas.api_handler.file_type_utils.BytesIO',
                return_value=mocked_buffer_response), \
            patch('src.lambdas.api_handler.file_type_utils.ZipFile') as mock_zipfile:

            # Simula uso como context manager: with ZipFile(BytesIO(...)) as zf:
            mock_zipfile.return_value.__enter__.return_value = Mock()

            is_xlsx_mime_type(fake_xlsx_bytes)
        
        mock_zipfile.assert_called_once_with(mocked_buffer_response)
        assert mock_zipfile.return_value.__enter__.called

    def test_is_xlsx_mime_type_returns_false_if_zipfile_raises_exception(self):
        fake_xlsx_bytes = b"abc"
        mocked_buffer_response = Mock()
        mock_zipfile = Mock(side_effect=Exception("Test exception"))
        
        with patch('src.lambdas.api_handler.file_type_utils.is_zip_mime_type', return_value=True), \
            patch('src.lambdas.api_handler.file_type_utils.BytesIO',
                return_value=mocked_buffer_response), \
                    patch('src.lambdas.api_handler.file_type_utils.ZipFile', mock_zipfile):
            assert is_xlsx_mime_type(fake_xlsx_bytes) is False
        
    
    def test_is_xlsx_mime_type_calls_is_zip_mime_type_with_bytes(self):
        fake_xlsx_bytes = b"abc"
        mocked_buffer_response = Mock()

        with patch('src.lambdas.api_handler.file_type_utils.is_zip_mime_type', return_value=True) as mocked_is_zip_mime_type, \
            patch('src.lambdas.api_handler.file_type_utils.BytesIO', return_value=mocked_buffer_response), \
                    patch('src.lambdas.api_handler.file_type_utils.ZipFile'):
            is_xlsx_mime_type(fake_xlsx_bytes)
        mocked_is_zip_mime_type.assert_called_once_with(fake_xlsx_bytes)

    def test_is_xlsx_mime_type_returns_false_if_is_zip_mime_type_returns_false(self):
        fake_xlsx_bytes = b"abc"
        mocked_buffer_response = Mock()
        
        with patch('src.lambdas.api_handler.file_type_utils.is_zip_mime_type', return_value=False), \
            patch('src.lambdas.api_handler.file_type_utils.BytesIO', return_value=mocked_buffer_response), \
                    patch('src.lambdas.api_handler.file_type_utils.ZipFile'):
            assert is_xlsx_mime_type(fake_xlsx_bytes) is False

    def test_infer_file_type_return_pdf(self):
        assert infer_file_type_from_extension("document.pdf") is DocumentInputType.PDF
        assert infer_file_type_from_extension("DOCUMENT.PDF") is DocumentInputType.PDF


    def test_infer_file_type_from_extension_return_xlsx(self):
        assert infer_file_type_from_extension("workbook.xlsx") is DocumentInputType.XLSX
        assert infer_file_type_from_extension("WORKBOOK.XLSX") is DocumentInputType.XLSX

    def test_infer_file_type_from_extension_return_xls(self):
        assert infer_file_type_from_extension("sheet.xls") is DocumentInputType.XLS
        assert infer_file_type_from_extension("SHEET.XLS") is DocumentInputType.XLS



    def test_infer_file_type_from_extension_unsupported_extension(self):
        """infer_file_type_from_extension must reject unsupported extensions."""
        with pytest.raises(ValueError) as exc:
            infer_file_type_from_extension("image.png")

        assert "Unsupported document type" in str(exc.value)


    def test_is_pdf_mime_type_return_true_for_valid_pdf_header(self):
        """is_pdf_mime_type returns True for standard PDF header."""
        pdf_bytes = b"%PDF-1.4\n%...\nrest-of-file"
        assert is_pdf_mime_type(pdf_bytes) is True


    def test_is_pdf_mime_type_return_false_for_non_pdf(self):
        """is_pdf_mime_type returns False for non-PDF content."""
        not_pdf = b"\xD0\xCF\x11\xE0\x00\x00\x00\x00..."  # XLS header
        assert is_pdf_mime_type(not_pdf) is False


    def test_is_xls_mime_type_return_true_for_ole_header(self):
        """is_xls_mime_type returns True for legacy XLS OLE header."""
        xls_bytes = b"\xD0\xCF\x11\xE0\x00\x00\x00\x00rest-of-file"
        assert is_xls_mime_type(xls_bytes) is True


    def test_is_xls_mime_type_return_false_for_other_formats(self):
        """is_xls_mime_type returns False for non-XLS content."""
        pdf_bytes = b"%PDF-1.7\n"
        xlsx_bytes = b"PK\x03\x04rest-of-zip"
        assert is_xls_mime_type(pdf_bytes) is False
        assert is_xls_mime_type(xlsx_bytes) is False


    def test_is_xlsx_mime_type_return_true_for_ooxml_zip(self):
        """is_xlsx_mime_type returns True for OOXML XLSX ZIP package."""
        buffer = io.BytesIO()
        # Minimal OOXML structure for a workbook
        with zipfile.ZipFile(buffer, mode="w", compression=zipfile.ZIP_DEFLATED) as zf:
            zf.writestr("[Content_Types].xml", "<Types></Types>")
            zf.writestr("xl/workbook.xml", "<workbook></workbook>")

        xlsx_bytes = buffer.getvalue()
        assert is_xlsx_mime_type(xlsx_bytes) is True


    def test_is_xlsx_mime_type_return_false_for_plain_zip_without_excel_files(self):
        """is_xlsx_mime_type returns False for generic ZIPs without xl/ entries."""
        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, mode="w", compression=zipfile.ZIP_DEFLATED) as zf:
            zf.writestr("docs/readme.txt", "hello")

        zip_bytes = buffer.getvalue()
        assert is_xlsx_mime_type(zip_bytes) is False


    def test_is_xlsx_mime_type_return_false_for_non_zip_content(self):
        """is_xlsx_mime_type returns False for non-ZIP bytes."""
        not_zip = b"%PDF-1.4\nnot-a-zip"
        assert is_xlsx_mime_type(not_zip) is False


    def test_is_zip_mime_type_return_true_for_valid_zip_header(self):
        """is_zip_mime_type returns True for basic PK zip header."""
        zip_bytes = b"PK\x03\x04rest-of-file"
        assert is_zip_mime_type(zip_bytes) is True


    def test_is_zip_mime_type_return_false_for_non_zip_content(self):
        """is_zip_mime_type returns False for non-zip content."""
        not_zip = b"%PDF-1.4\nnot-a-zip"
        assert is_zip_mime_type(not_zip) is False


class TestFileTypeDetection():
    def test_detect_file_type_is_called_with_bytes(self):
        pass

    def test_detect_file_type_calls_infer_file_type_from_extension(self):
        pass

    def test_detect_file_type_calls_is_pdf_mime_type(self):
        """detect_file_type must call is_pdf_mime_type infer_file_type_from_extension returns PDF"""
        pass

    def test_detect_file_type_calls_is_xls_mime_type(self):
        """detect_file_type must call is_xls_mime_type if infer_file_type_from_extension returns XLS"""
        pass

    def test_detect_file_type_calls_is_xlsx_mime_type(self):
        """detect_file_type must call is_xlsx_mime_type if infer_file_type_from_extension returns XLSX"""
        pass

    def test_detect_file_type_calls_is_zip_mime_type(self):
        """detect_file_type must call is_zip_mime_type if infer_file_type_from_extension returns XLSX"""
        pass