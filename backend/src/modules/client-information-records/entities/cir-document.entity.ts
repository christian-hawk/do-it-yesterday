import { ApiProperty } from '@nestjs/swagger';
import {
    Column,
    CreateDateColumn,
    DeleteDateColumn,
    Entity,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { ClientInformationRecordEntity } from './client-information-record.entity';

@Entity('cir_documents')
export class CirDocumentEntity {
    @ApiProperty()
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'uuid', nullable: true, name: 'uploaded_by' })
    uploadedBy: string | null;

    @Column({ type: 'uuid', nullable: true, name: 'client_information_record_id' })
    clientInformationRecordId: string | null;

    @ManyToOne(() => ClientInformationRecordEntity, { onDelete: 'CASCADE', nullable: true })
    @JoinColumn({ name: 'client_information_record_id' })
    clientInformationRecord: ClientInformationRecordEntity | null;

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
    parseStatus: string | null; // 'Pending' | 'Parsing' | 'Parsed' | 'Failed'

    @Column({ type: 'text', nullable: true, name: 'ml_job_id' })
    mlJobId: string | null;

    @Column({ type: 'text', nullable: true, name: 'ml_error_message' })
    mlErrorMessage: string | null;

    @Column({ type: 'decimal', precision: 5, scale: 4, nullable: true, name: 'confidence' })
    confidence: number | null; // Document-level confidence from ML pipeline (0-1 range)

    @Column({ type: 'text', nullable: true, name: 'ml_job_status' })
    mlJobStatus: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'REJECTED' | null;

    @Column({ type: 'timestamptz', nullable: true, name: 'ml_processing_started_at' })
    mlProcessingStartedAt: Date | null;

    @ApiProperty({ description: 'Configuration for version upgrade (e.g. target version, major upgrade)' })
    @Column({ type: 'jsonb', nullable: true, name: 'version_config' })
    versionConfig: any | null;

    @Column({ type: 'timestamptz', nullable: true, name: 'ml_processing_completed_at' })
    mlProcessingCompletedAt: Date | null;

    @Column({ type: 'text', nullable: true, name: 'ml_validation_status' })
    mlValidationStatus: 'VALID' | 'LOW_CONFIDENCE' | null;

    @ApiProperty({ description: 'User ID who uploaded the document' })
    @Column({ type: 'uuid', nullable: true, name: 'uploaded_by' })
    uploadedBy: string | null;

    @CreateDateColumn({ type: 'timestamp', name: 'created_at' })
    createdAt: Date;

    @UpdateDateColumn({ type: 'timestamp', name: 'updated_at' })
    updatedAt: Date;

    @DeleteDateColumn({ type: 'timestamp', name: 'deleted_at', nullable: true })
    deletedAt?: Date | null;
}

