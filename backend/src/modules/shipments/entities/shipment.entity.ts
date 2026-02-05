import { ApiProperty } from '@nestjs/swagger';
import {
    Column,
    CreateDateColumn,
    DeleteDateColumn,
    Entity,
    OneToMany,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { LotEntity } from './lot.entity';
import { ShipmentDocumentEntity } from './shipment-document.entity';
import { QualityReviewEntity } from './quality-review.entity';
import { ExpiryVerificationEntity } from './expiry-verification.entity';
import { FinalDispositionEntity } from './final-disposition.entity';
import { DeviationEntity } from './deviation.entity';

@Entity('shipments')
export class ShipmentEntity {
    @ApiProperty()
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'text', nullable: true, name: 'project_id' })
    projectId: string | null;

    @Column({ type: 'text', nullable: true, name: 'project_title' })
    projectTitle: string | null;

    @Column({ type: 'varchar', nullable: true, name: 'project_status' })
    projectStatus: string | null;

    @Column({ type: 'date', nullable: true, name: 'project_due_date' })
    projectDueDate: Date | null;

    @Column({ type: 'text', nullable: true, name: 'assignee_name' })
    assigneeName: string | null;

    @Column({ type: 'text', nullable: true, name: 'assignee_title' })
    assigneeTitle: string | null;

    @Column({ type: 'uuid', nullable: true })
    customer: string | null;

    @Column({ type: 'uuid', nullable: true, name: 'product_id' })
    productId: string | null;

    @Column({ type: 'text', nullable: true, name: 'product_name_and_size' })
    productNameAndSize: string | null;

    @Column({ type: 'text', nullable: true })
    fabricator: string | null;

    @Column({ type: 'text', nullable: true, name: 'shipment_ref' })
    shipmentRef: string | null;

    @Column({ type: 'date', nullable: true, name: 'receiving_date' })
    receivingDate: Date | null;

    @Column({ type: 'text', nullable: true, name: 'receiving_number' })
    receivingNumber: string | null;

    @Column({ type: 'text', nullable: true })
    warehouse: string | null;

    @Column({ type: 'boolean', nullable: true, name: 'is_direct_shipment' })
    isDirectShipment: boolean | null;

    @Column({ type: 'text', nullable: true, name: 'regulatory_scope' })
    regulatoryScope: string | null;

    @Column({ type: 'boolean', default: true, name: 'is_draft' })
    isDraft: boolean;

    @Column({ type: 'int', default: 0, name: 'progress_percent' })
    progressPercent: number;

    @Column({ type: 'text', nullable: true, name: 'csv_export_uri' })
    csvExportUri: string | null;

    @ApiProperty({ description: 'Number of validation errors across all documents' })
    @Column({ type: 'int', default: 0, name: 'validation_errors_count' })
    validationErrorsCount: number;

    @ApiProperty({ description: 'Number of validation warnings across all documents' })
    @Column({ type: 'int', default: 0, name: 'validation_warnings_count' })
    validationWarningsCount: number;

    @ApiProperty({ description: 'When shipment was last validated' })
    @Column({ type: 'timestamp', nullable: true, name: 'last_validated_at' })
    lastValidatedAt: Date | null;

    @Column({ type: 'date', nullable: true, name: 'predicted_release_no_lab' })
    predictedReleaseNoLab: Date | null;

    @Column({ type: 'date', nullable: true, name: 'predicted_release_with_lab' })
    predictedReleaseWithLab: Date | null;

    @Column({ type: 'date', nullable: true, name: 'release_date' })
    releaseDate: Date | null;

    @CreateDateColumn({ type: 'timestamp', name: 'created_at' })
    createdAt: Date;

    @UpdateDateColumn({ type: 'timestamp', name: 'updated_at' })
    updatedAt: Date;

    @DeleteDateColumn({ type: 'timestamp', name: 'deleted_at', nullable: true })
    deletedAt?: Date | null;

    @OneToMany(() => LotEntity, (lot) => lot.shipment)
    lots: LotEntity[];

    @OneToMany(() => ShipmentDocumentEntity, (doc) => doc.shipment)
    documents: ShipmentDocumentEntity[];

    // One-to-one by PK in related tables, modeled as one-to-many for simplicity here
    @OneToMany(() => QualityReviewEntity, (qr) => qr.shipment)
    qualityReview: QualityReviewEntity[];

    @OneToMany(() => ExpiryVerificationEntity, (ev) => ev.shipment)
    expiryVerification: ExpiryVerificationEntity[];

    @OneToMany(() => FinalDispositionEntity, (fd) => fd.shipment)
    finalDisposition: FinalDispositionEntity[];

    @OneToMany(() => DeviationEntity, (dev) => dev.shipment)
    deviations: DeviationEntity[];

    @ApiProperty({ description: 'Document provision data as JSONB', nullable: true })
    @Column({ type: 'jsonb', nullable: true, name: 'document_provisions' })
    documentProvisions: Record<string, any> | null;
}
