from io import BytesIO
from pathlib import Path
from zipfile import BadZipFile, ZipFile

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
    suffix = Path(filename).suffix.lower()
    extension_to_document_type = {
        '.pdf': DocumentInputType.PDF,
        '.xlsx': DocumentInputType.XLSX,
        '.xls': DocumentInputType.XLS,
        '.jpeg': DocumentInputType.JPEG,
        '.jpg': DocumentInputType.JPEG,
        '.png': DocumentInputType.PNG,
    }

    try:
        return extension_to_document_type[suffix]
    except KeyError as exc:
        raise ValueError(f"Unsupported document type for file: {filename}") from exc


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
    return file_bytes.startswith(b'\xD0\xCF\x11\xE0')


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
    except BadZipFile:
        return False

def is_jpeg_mime_type(file_bytes: bytes) -> bool:
    """Check if file bytes represent a JPEG image.

    JPEG files start with FF D8 FF, followed by a marker byte (E0=JFIF, E1=Exif, etc).
    We check only the first 3 bytes which are common to all JPEG variants.

    Args:
        file_bytes: Raw bytes of the file

    Returns:
        True if the file is a JPEG, False otherwise
    """
    return file_bytes.startswith(b'\xFF\xD8\xFF')


def is_png_mime_type(file_bytes: bytes) -> bool:
    """Check if file bytes represent a PNG image.

    PNG files start with an 8-byte signature: 89 50 4E 47 0D 0A 1A 0A

    Args:
        file_bytes: Raw bytes of the file

    Returns:
        True if the file is a PNG, False otherwise
    """
    return file_bytes.startswith(b'\x89PNG\r\n\x1a\n')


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
    mime_validators = {
        DocumentInputType.PDF: is_pdf_mime_type,
        DocumentInputType.XLS: is_xls_mime_type,
        DocumentInputType.XLSX: is_xlsx_mime_type,
        DocumentInputType.JPEG: is_jpeg_mime_type,
        DocumentInputType.PNG: is_png_mime_type,
    }

    validator = mime_validators[file_type]
    if not validator(file_bytes):
        raise ValueError(
            f"File {filename} has {file_type.value} extension but MIME type validation failed"
        )

    return file_type
