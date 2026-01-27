import { ApiProperty } from '@nestjs/swagger';
import {
    Column,
    CreateDateColumn,
    Entity,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { ShipmentEntity } from './shipment.entity';

export type AnalysisType = 'mentions' | 'cross_document';

export interface DeviationDetectionResult {
    id: string;
    type: 'data_mismatch' | 'missing_data' | 'compliance_issue' | 'version_discrepancy' | 'specification_deviation' | 'deviation_mention';
    severity: 'critical' | 'high' | 'medium' | 'low';
    title: string;
    description: string;
    documentsInvolved: string[];
    fieldsInvolved?: string[];
    expectedValue?: string;
    actualValue?: string;
    recommendation?: string;
    confidence: number;
    // For deviation mentions
    deviationNumber?: string;
    deviationStatus?: string;
    dateOpened?: string;
    dateClosed?: string;
}

export interface DocumentAnalyzed {
    id: string;
    type: string;
    filename: string;
}

@Entity('deviation_detections')
export class DeviationDetectionEntity {
    @ApiProperty({ description: 'Unique identifier for the deviation detection record' })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({ description: 'ID of the shipment being analyzed' })
    @Column({ type: 'uuid', name: 'shipment_id' })
    shipmentId: string;

    @ManyToOne(() => ShipmentEntity, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'shipment_id' })
    shipment: ShipmentEntity;

    @ApiProperty({ description: 'Type of analysis: mentions (within docs) or cross_document (between docs)' })
    @Column({ type: 'varchar', length: 20, name: 'analysis_type', default: 'cross_document' })
    analysisType: AnalysisType;

    @ApiProperty({ description: 'SHA-256 hash of document IDs and timestamps for cache invalidation' })
    @Column({ type: 'text', name: 'documents_hash' })
    documentsHash: string;

    @ApiProperty({ description: 'List of documents that were analyzed' })
    @Column({ type: 'jsonb', name: 'documents_analyzed', default: [] })
    documentsAnalyzed: DocumentAnalyzed[];

    @ApiProperty({ description: 'Deviations found during analysis' })
    @Column({ type: 'jsonb', name: 'deviations_found', default: [] })
    deviationsFound: DeviationDetectionResult[];

    @ApiProperty({ description: 'AI-generated summary of the analysis', nullable: true })
    @Column({ type: 'text', nullable: true, name: 'ai_summary' })
    aiSummary: string | null;

    @ApiProperty({ description: 'Overall confidence of the detection (0-1)', nullable: true })
    @Column({ type: 'decimal', precision: 4, scale: 3, nullable: true })
    confidence: number | null;

    @ApiProperty({ description: 'Status of the detection: pending, processing, completed, failed' })
    @Column({ type: 'varchar', length: 20, default: 'pending' })
    status: 'pending' | 'processing' | 'completed' | 'failed';

    @ApiProperty({ description: 'Error message if detection failed', nullable: true })
    @Column({ type: 'text', nullable: true, name: 'error_message' })
    errorMessage: string | null;

    @ApiProperty({ description: 'Timestamp when analysis was completed', nullable: true })
    @Column({ type: 'timestamp', name: 'analyzed_at', nullable: true })
    analyzedAt: Date | null;

    @ApiProperty({ description: 'Timestamp when record was created' })
    @CreateDateColumn({ type: 'timestamp', name: 'created_at' })
    createdAt: Date;

    @ApiProperty({ description: 'Timestamp when record was last updated' })
    @UpdateDateColumn({ type: 'timestamp', name: 'updated_at' })
    updatedAt: Date;
}
