import { ApiProperty } from '@nestjs/swagger';

export class InProcessDocumentDto {
    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef' })
    documentId: string;

    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef' })
    entityId: string;

    @ApiProperty({ example: 'Client ABC - CIR-001' })
    entityName: string;

    @ApiProperty({ example: 'document.pdf' })
    filename: string;

    @ApiProperty({ example: 'ml-job-12345' })
    mlJobId: string;

    @ApiProperty({ enum: ['PENDING', 'RUNNING', 'COMPLETED', 'FAILED', 'REJECTED', 'CANCELLED'], example: 'RUNNING' })
    mlJobStatus: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'REJECTED' | 'CANCELLED';

    @ApiProperty({ example: '2025-01-01T12:00:00Z' })
    mlProcessingStartedAt: Date;

    @ApiProperty({ example: 95.5, required: false })
    confidence?: number;

    @ApiProperty({ example: 45, required: false })
    processingDurationSeconds?: number;
}

export class DocumentStatusDto {
    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef' })
    documentId: string;

    @ApiProperty({ enum: ['PENDING', 'RUNNING', 'COMPLETED', 'FAILED', 'REJECTED', 'CANCELLED'], example: 'COMPLETED' })
    mlJobStatus: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'REJECTED' | 'CANCELLED';

    @ApiProperty({ example: 95.5, required: false })
    confidence?: number;

    @ApiProperty({ enum: ['VALID', 'LOW_CONFIDENCE'], required: false })
    mlValidationStatus?: 'VALID' | 'LOW_CONFIDENCE';

    @ApiProperty({ example: 'Pending', enum: ['Pending', 'Parsing', 'Parsed', 'Failed', 'Cancelled'] })
    parseStatus: string;

    @ApiProperty({ example: 'Error message', required: false })
    mlErrorMessage?: string;
}
