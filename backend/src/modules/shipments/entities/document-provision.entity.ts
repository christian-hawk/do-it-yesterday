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

/**
 * Entity for storing document provision information
 * Used in the "Documents Provided - Available and Acceptable" section
 */
@Entity('document_provisions')
export class DocumentProvisionEntity {
    @ApiProperty()
    @PrimaryColumn({ type: 'uuid', name: 'shipment_id' })
    shipmentId: string;

    @ManyToOne(() => ShipmentEntity, (shipment) => shipment.documentProvisions, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'shipment_id' })
    shipment: ShipmentEntity;

    // Fabricator's/Manufacturer's C of A
    @Column({ type: 'varchar', nullable: true, name: 'fab_coa_status' })
    fabCoaStatus: 'Yes' | 'No' | 'N/A' | null;

    @Column({ type: 'uuid', nullable: true, name: 'fab_coa_document_id' })
    fabCoaDocumentId: string | null;

    // Fabricator's/Manufacturer's C of C
    @Column({ type: 'varchar', nullable: true, name: 'fab_coc_status' })
    fabCocStatus: 'Yes' | 'No' | 'N/A' | null;

    @Column({ type: 'uuid', nullable: true, name: 'fab_coc_document_id' })
    fabCocDocumentId: string | null;

    // Fabricator's/Manufacturer's C of M
    @Column({ type: 'varchar', nullable: true, name: 'fab_com_status' })
    fabComStatus: 'Yes' | 'No' | 'N/A' | null;

    @Column({ type: 'uuid', nullable: true, name: 'fab_com_document_id' })
    fabComDocumentId: string | null;

    // HC Group 2 Lot Release Letter
    @Column({ type: 'varchar', nullable: true, name: 'hc_group2_status' })
    hcGroup2Status: 'Yes' | 'No' | 'N/A' | null;

    @Column({ type: 'uuid', nullable: true, name: 'hc_group2_document_id' })
    hcGroup2DocumentId: string | null;

    // HC Group 3 Lot Release Letter
    @Column({ type: 'varchar', nullable: true, name: 'hc_group3_status' })
    hcGroup3Status: 'Yes' | 'No' | 'N/A' | null;

    @Column({ type: 'uuid', nullable: true, name: 'hc_group3_document_id' })
    hcGroup3DocumentId: string | null;

    // HC Group 4 Faxback
    @Column({ type: 'varchar', nullable: true, name: 'hc_group4_status' })
    hcGroup4Status: 'Yes' | 'No' | 'N/A' | null;

    @Column({ type: 'uuid', nullable: true, name: 'hc_group4_document_id' })
    hcGroup4DocumentId: string | null;

    // Batch Certificate
    @Column({ type: 'varchar', nullable: true, name: 'batch_certificate_status' })
    batchCertificateStatus: 'Yes' | 'No' | 'N/A' | null;

    @Column({ type: 'uuid', nullable: true, name: 'batch_certificate_document_id' })
    batchCertificateDocumentId: string | null;

    // Executed Batch Record
    @Column({ type: 'varchar', nullable: true, name: 'executed_batch_record_status' })
    executedBatchRecordStatus: 'Yes' | 'No' | 'N/A' | null;

    @Column({ type: 'uuid', nullable: true, name: 'executed_batch_record_document_id' })
    executedBatchRecordDocumentId: string | null;

    @CreateDateColumn({ type: 'timestamp', name: 'created_at' })
    createdAt: Date;

    @UpdateDateColumn({ type: 'timestamp', name: 'updated_at' })
    updatedAt: Date;

    @DeleteDateColumn({ type: 'timestamp', name: 'deleted_at', nullable: true })
    deletedAt?: Date | null;
}
