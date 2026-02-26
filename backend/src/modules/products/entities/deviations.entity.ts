import { ApiProperty } from '@nestjs/swagger';
import {
    Column,
    CreateDateColumn,
    Entity,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
    DeleteDateColumn,
} from 'typeorm';
import { ProductEntity } from './product.entity';
import { ShipmentEntity } from '@qc/modules/shipments/entities';

@Entity('product_deviations')
export class DeviationsEntity {
    @ApiProperty({ description: 'Unique ID for the Deviation' })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({ example: '2019-006', description: 'Deviation Number' })
    @Column({ type: 'varchar', length: 50, unique: true, name: 'deviation_number' })
    deviationNumber: string;

    @ApiProperty({ description: 'Product ID' })
    @Column({ type: 'uuid', name: 'product_id' })
    productId: string;

    @ApiProperty({ description: 'Product reference', type: () => ProductEntity })
    @ManyToOne(() => ProductEntity)
    @JoinColumn({ name: 'product_id' })
    product: ProductEntity;

    @ApiProperty({ example: 'Temperature excursion during shipping', description: 'Description of the deviation' })
    @Column({ type: 'text', nullable: true, name: 'description' })
    description: string;

    @ApiProperty({ example: 'Do not release without QA approval', description: 'Reference note for the deviation' })
    @Column({ type: 'text', nullable: true, name: 'reference_note' })
    referenceNote: string;

    @ApiProperty({ example: '2023-05-12', description: 'Date when deviation was opened' })
    @Column({ type: 'date', nullable: true, name: 'date_opened' })
    dateOpened: Date;

    @ApiProperty({ example: '2023-05-25', description: 'Date when deviation was closed' })
    @Column({ type: 'date', nullable: true, name: 'date_closed' })
    dateClosed: Date;

    @ApiProperty({ example: 'Closed', description: 'Current status of the deviation' })
    @Column({ type: 'varchar', length: 50, nullable: true, name: 'status' })
    status: string;

    @ApiProperty({ example: 'No impact on product quality', description: 'Impact assessment' })
    @Column({ type: 'text', nullable: true, name: 'impact' })
    impact: string;

    @ApiProperty({ example: 'Stability data supports excursion range', description: 'How the deviation was resolved' })
    @Column({ type: 'text', nullable: true, name: 'resolution' })
    resolution: string;

    @ApiProperty({ example: 'Fabricator', description: 'Source of the deviation: Fabricator, TestLab, or Internal' })
    @Column({ type: 'varchar', length: 20, default: 'Internal', name: 'source' })
    source: string;

    @ApiProperty({ description: 'Shipment ID if linked to a disposition' })
    @Column({ type: 'uuid', nullable: true, name: 'shipment_id' })
    shipmentId: string | null;

    @ManyToOne(() => ShipmentEntity, { nullable: true })
    @JoinColumn({ name: 'shipment_id' })
    shipment: ShipmentEntity;

    @ApiProperty({ example: 'LOT-2024-0312', description: 'Lot number associated with the deviation' })
    @Column({ type: 'varchar', length: 100, nullable: true, name: 'lot_number' })
    lotNumber: string | null;

    @ApiProperty({ description: 'Corrective action taken' })
    @Column({ type: 'text', nullable: true, name: 'corrective_action' })
    correctiveAction: string | null;

    @ApiProperty({ description: 'Preventive action planned or taken' })
    @Column({ type: 'text', nullable: true, name: 'preventive_action' })
    preventiveAction: string | null;

    @ApiProperty({ description: 'ID of the source document that created this deviation' })
    @Column({ type: 'uuid', nullable: true, name: 'source_document_id' })
    sourceDocumentId: string | null;

    @ApiProperty({ description: 'Timestamp when the record was created' })
    @CreateDateColumn({ type: 'timestamp', name: 'created_at' })
    createdAt: Date;

    @ApiProperty({ description: 'Timestamp when the record was last updated' })
    @UpdateDateColumn({ type: 'timestamp', name: 'updated_at' })
    updatedAt: Date;

    @ApiProperty({ description: 'Timestamp when the record was deleted (soft delete)' })
    @DeleteDateColumn({ type: 'timestamp', nullable: true, name: 'deleted_at' })
    deletedAt: Date | null;
}
