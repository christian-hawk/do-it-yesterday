import { ApiProperty } from '@nestjs/swagger';
import {
    Column,
    CreateDateColumn,
    DeleteDateColumn,
    Entity,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';

@Entity('finished_product_specification_documents')
export class FinishedProductSpecificationDocumentEntity {
    @ApiProperty()
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'uuid', nullable: true, name: 'uploaded_by' })
    uploadedBy: string | null;

    @Column({ type: 'uuid', name: 'product_id' })
    productId: string;

    @Column({ type: 'varchar', name: 'type' })
    type: string;

    @Column({ type: 'text', name: 'filename' })
    filename: string;

    @Column({ type: 'text', nullable: true, name: 'mime_type' })
    mimeType: string | null;

    @Column({ type: 'text', nullable: true, name: 'storage_uri' })
    storageUri: string | null;

    @Column({ type: 'text', nullable: true, name: 'sha256' })
    sha256: string | null;

    @Column({ type: 'timestamptz', nullable: true, name: 'uploaded_at' })
    uploadedAt: Date | null;

    @Column({ type: 'timestamptz', nullable: true, name: 'parsed_at' })
    parsedAt: Date | null;

    @Column({ type: 'text', nullable: true, name: 'parse_status' })
    parseStatus: string | null;

    @Column({ type: 'text', nullable: true, name: 'ml_job_id' })
    mlJobId: string | null;

    @Column({ type: 'text', nullable: true, name: 'ml_error_message' })
    mlErrorMessage: string | null;

    @Column({ type: 'decimal', precision: 5, scale: 4, nullable: true, name: 'confidence' })
    confidence: number | null;

    @Column({ type: 'text', nullable: true, name: 'ml_job_status' })
    mlJobStatus: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'REJECTED' | null;

    @Column({ type: 'timestamptz', nullable: true, name: 'ml_processing_started_at' })
    mlProcessingStartedAt: Date | null;

    @Column({ type: 'timestamptz', nullable: true, name: 'ml_processing_completed_at' })
    mlProcessingCompletedAt: Date | null;

    @Column({ type: 'text', nullable: true, name: 'ml_validation_status' })
    mlValidationStatus: 'VALID' | 'LOW_CONFIDENCE' | null;

    @Column({ type: 'jsonb', nullable: true, name: 'ml_extraction_context' })
    mlExtractionContext: any | null;

    @Column({ type: 'text', nullable: true, name: 'document_title' })
    documentTitle: string | null;

    @Column({ type: 'text', nullable: true, name: 'document_version' })
    documentVersion: string | null;

    @Column({ type: 'text', nullable: true, name: 'document_number' })
    documentNumber: string | null;

    @CreateDateColumn({ type: 'timestamp', name: 'created_at' })
    createdAt: Date;

    @UpdateDateColumn({ type: 'timestamp', name: 'updated_at' })
    updatedAt: Date;

    @DeleteDateColumn({ type: 'timestamp', name: 'deleted_at', nullable: true })
    deletedAt?: Date | null;
}
