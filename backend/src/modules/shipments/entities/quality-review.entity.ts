import { ApiProperty } from '@nestjs/swagger';
import {
    Column,
    CreateDateColumn,
    DeleteDateColumn,
    Entity,
    JoinColumn,
    ManyToOne,
    PrimaryColumn,
    UpdateDateColumn,
} from 'typeorm';
import { ShipmentEntity } from './shipment.entity';

@Entity('quality_reviews')
export class QualityReviewEntity {
    @ApiProperty()
    @PrimaryColumn({ type: 'uuid', name: 'shipment_id' })
    shipmentId: string;

    @ManyToOne(() => ShipmentEntity, (shipment) => shipment.qualityReview, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'shipment_id' })
    shipment: ShipmentEntity;

    @Column({ type: 'boolean', nullable: true, name: 'is_prev_reviewed' })
    isPrevReviewed: boolean | null;
    @Column({ type: 'text', nullable: true, name: 'previous_review_reference' })
    previousReviewReference: string | null;
    @Column({ type: 'text', nullable: true, name: 'fabricator_deviation_number' })
    fabricatorDeviationNumber: string | null;
    @Column({ type: 'text', nullable: true, name: 'fabricator_rework_number' })
    fabricatorReworkNumber: string | null;

    @Column({ type: 'boolean', nullable: true, name: 'is_fab_coa_acceptable' })
    isFabCoaAcceptable: boolean | null;
    @Column({ type: 'boolean', nullable: true, name: 'is_fab_coc_acceptable' })
    isFabCocAcceptable: boolean | null;
    @Column({ type: 'boolean', nullable: true, name: 'is_batch_certificate_acceptable' })
    isBatchCertificateAcceptable: boolean | null;
    @Column({ type: 'boolean', nullable: true, name: 'is_executed_batch_record_acceptable' })
    isExecutedBatchRecordAcceptable: boolean | null;
    @Column({ type: 'boolean', nullable: true, name: 'are_warehouse_reports_acceptable' })
    areWarehouseReportsAcceptable: boolean | null;
    @Column({ type: 'boolean', nullable: true, name: 'are_temp_data_loggers_acceptable' })
    areTempDataLoggersAcceptable: boolean | null;
    @Column({ type: 'boolean', nullable: true, name: 'is_exempt_from_testing' })
    isExemptFromTesting: boolean | null;
    @Column({ type: 'boolean', nullable: true, name: 'is_full_testing_required' })
    isFullTestingRequired: boolean | null;
    @Column({ type: 'boolean', nullable: true, name: 'is_annual_confirmatory_required' })
    isAnnualConfirmatoryRequired: boolean | null;
    @Column({ type: 'boolean', nullable: true, name: 'is_identity_testing_required' })
    isIdentityTestingRequired: boolean | null;
    @Column({ type: 'boolean', nullable: true, name: 'is_packaging_inspection_acceptable' })
    isPackagingInspectionAcceptable: boolean | null;

    @CreateDateColumn({ type: 'timestamp', name: 'created_at' })
    createdAt: Date;
    @UpdateDateColumn({ type: 'timestamp', name: 'updated_at' })
    updatedAt: Date;
    @DeleteDateColumn({ type: 'timestamp', name: 'deleted_at', nullable: true })
    deletedAt?: Date | null;
}

