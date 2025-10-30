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
import { ShipmentDocumentEntity } from './shipment-document.entity';

@Entity('shipment_checklist_items')
export class ShipmentChecklistItemEntity {
    @ApiProperty()
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'uuid', name: 'shipment_id' })
    shipmentId: string;

    @ManyToOne(() => ShipmentEntity, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'shipment_id' })
    shipment: ShipmentEntity;

    @Column({ type: 'text', name: 'document_type' })
    documentType: string;

    @Column({ type: 'text' })
    label: string;

    @Column({ type: 'boolean', default: false, name: 'is_required' })
    isRequired: boolean;

    @Column({ type: 'boolean', default: false, name: 'is_archive_only' })
    isArchiveOnly: boolean;

    @Column({ type: 'text', default: 'Pending' })
    status: string; // 'Pending' | 'Uploaded' | 'Parsed' | 'Reviewed' | 'Skipped'

    @Column({ type: 'uuid', nullable: true, name: 'document_id' })
    documentId: string | null;

    @ManyToOne(() => ShipmentDocumentEntity, { nullable: true })
    @JoinColumn({ name: 'document_id' })
    document: ShipmentDocumentEntity | null;

    @Column({ type: 'int', name: 'item_order' })
    itemOrder: number;

    @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
    createdAt: Date;

    @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
    updatedAt: Date;
}
