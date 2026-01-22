export type MLJobStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'REJECTED';
export type MLValidationStatus = 'VALID' | 'LOW_CONFIDENCE';
export type ParseStatus = 'Pending' | 'Parsing' | 'Parsed' | 'Failed';

export interface InProcessDocument {
    documentId: string;
    entityId: string;
    entityName: string;
    entityType?: string;
    filename: string;
    mlJobId: string;
    mlJobStatus: MLJobStatus;
    mlProcessingStartedAt: Date;
    confidence?: number;
    processingDurationSeconds?: number;
}

export interface DocumentStatus {
    documentId: string;
    mlJobStatus: MLJobStatus;
    confidence?: number;
    mlValidationStatus?: MLValidationStatus;
    parseStatus: ParseStatus;
    mlErrorMessage?: string;
}
