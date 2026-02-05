import { BadRequestException } from '@nestjs/common';

/** Maximum file size: 50MB */
export const MAX_FILE_SIZE = 50 * 1024 * 1024;

const MAGIC_BYTES_MAP: Record<string, number[][]> = {
    'application/pdf': [[0x25, 0x50, 0x44, 0x46]], // %PDF
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': [[0x50, 0x4b, 0x03, 0x04]], // PK (ZIP)
    'application/vnd.ms-excel': [[0xd0, 0xcf, 0x11, 0xe0]], // OLE compound doc
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': [[0x50, 0x4b, 0x03, 0x04]], // PK (ZIP)
    'application/msword': [[0xd0, 0xcf, 0x11, 0xe0]], // OLE compound doc
    'image/jpeg': [[0xff, 0xd8, 0xff]], // JPEG
    'image/jpg': [[0xff, 0xd8, 0xff]], // JPG (same as JPEG)
    'image/png': [[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]], // PNG
};

/**
 * Validates that a file's magic bytes match its declared MIME type.
 * Throws BadRequestException if the content doesn't match.
 */
export function validateFileContent(file: Express.Multer.File): void {
    if (!file.buffer || file.buffer.length < 4) {
        throw new BadRequestException('File is empty or too small');
    }

    if (file.size > MAX_FILE_SIZE) {
        throw new BadRequestException(`File size exceeds maximum allowed size of ${MAX_FILE_SIZE / (1024 * 1024)}MB`);
    }

    const expectedPatterns = MAGIC_BYTES_MAP[file.mimetype];
    if (!expectedPatterns) {
        return; // No magic bytes check for unknown types
    }

    const matches = expectedPatterns.some((pattern) => pattern.every((byte, index) => file.buffer[index] === byte));

    if (!matches) {
        throw new BadRequestException('File content does not match the declared file type');
    }
}
