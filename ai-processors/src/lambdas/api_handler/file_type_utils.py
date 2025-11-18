"""File type detection utilities.

Provides functions to infer document types from file extensions and MIME type validation.
"""

from io import BytesIO
from zipfile import ZipFile
from src.shared.models.enums import DocumentInputType


def infer_file_type_from_extension(filename: str) -> DocumentInputType:
    """Infer document type from file extension.

    Args:
        filename: The filename to analyze (e.g., 'document.pdf')

    Returns:
        DocumentInputType enum value

    Raises:
        ValueError: If the file extension is not supported
    """
    lower_filename = filename.lower()

    if lower_filename.endswith('.pdf'):
        return DocumentInputType.PDF
    elif lower_filename.endswith('.xlsx'):
        return DocumentInputType.XLSX
    elif lower_filename.endswith('.xls'):
        return DocumentInputType.XLS
    else:
        raise ValueError(f"Unsupported document type for file: {filename}")


def is_pdf_mime_type(file_bytes: bytes) -> bool:
    """Check if file bytes represent a PDF document.

    Args:
        file_bytes: Raw bytes of the file

    Returns:
        True if the file is a PDF, False otherwise
    """
    return file_bytes.startswith(b'%PDF-')


def is_xls_mime_type(file_bytes: bytes) -> bool:
    """Check if file bytes represent a legacy XLS (OLE) document.

    Args:
        file_bytes: Raw bytes of the file

    Returns:
        True if the file is an XLS, False otherwise
    """
    return file_bytes.startswith(b'\xD0\xCF\x11\xE0\x00\x00\x00\x00')


def is_zip_mime_type(file_bytes: bytes) -> bool:
    """Check if file bytes represent a ZIP archive.

    Args:
        file_bytes: Raw bytes of the file

    Returns:
        True if the file is a ZIP, False otherwise
    """
    return file_bytes.startswith(b'PK\x03\x04')


def is_xlsx_mime_type(file_bytes: bytes) -> bool:
    """Check if file bytes represent an XLSX (OOXML) document.

    Args:
        file_bytes: Raw bytes of the file

    Returns:
        True if the file is an XLSX, False otherwise
    """
    if not is_zip_mime_type(file_bytes):
        return False
    try:
        buffer = BytesIO(file_bytes)
        with ZipFile(buffer) as zip_file:
            return any(file.startswith('xl/') for file in zip_file.namelist())
    except Exception:
        return False


def detect_file_type(filename: str, file_bytes: bytes) -> DocumentInputType:
    """Detect and validate file type using both extension and MIME type.

    Args:
        filename: The filename to analyze
        file_bytes: Raw bytes of the file

    Returns:
        DocumentInputType enum value

    Raises:
        ValueError: If file type validation fails
    """
    file_type = infer_file_type_from_extension(filename)

    if file_type == DocumentInputType.PDF:
        if not is_pdf_mime_type(file_bytes):
            raise ValueError(f"File {filename} has PDF extension but MIME type validation failed")
    elif file_type == DocumentInputType.XLS:
        if not is_xls_mime_type(file_bytes):
            raise ValueError(f"File {filename} has XLS extension but MIME type validation failed")
    elif file_type == DocumentInputType.XLSX:
        is_zip_mime_type(file_bytes)
        if not is_xlsx_mime_type(file_bytes):
            raise ValueError(f"File {filename} has XLSX extension but MIME type validation failed")

    return file_type
