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
import { ShipmentDocumentEntity } from './shipment-document.entity';

@Entity('document_parsed_fields')
export class DocumentParsedFieldEntity {
    @ApiProperty()
    @PrimaryColumn({ type: 'uuid', name: 'document_id' })
    documentId: string;

    @ApiProperty()
    @PrimaryColumn({ type: 'text', name: 'field_key' })
    fieldKey: string;

    @ManyToOne(() => ShipmentDocumentEntity, (doc) => doc.fields, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'document_id' })
    document: ShipmentDocumentEntity;

    @Column({ type: 'text', nullable: true, name: 'value_text' })
    valueText: string | null;

    @Column({ type: 'double precision', nullable: true, name: 'value_number' })
    valueNumber: number | null;

    @Column({ type: 'boolean', nullable: true, name: 'value_boolean' })
    valueBoolean: boolean | null;

    @Column({ type: 'date', nullable: true, name: 'value_date' })
    valueDate: string | null;

    @Column({ type: 'boolean', nullable: true, name: 'is_accepted' })
    isAccepted: boolean | null;

    @Column({ type: 'text', nullable: true, name: 'accepted_value_text' })
    acceptedValueText: string | null;

    @Column({ type: 'double precision', nullable: true, name: 'accepted_value_number' })
    acceptedValueNumber: number | null;

    @Column({ type: 'boolean', nullable: true, name: 'accepted_value_boolean' })
    acceptedValueBoolean: boolean | null;

    @Column({ type: 'date', nullable: true, name: 'accepted_value_date' })
    acceptedValueDate: string | null;

    @Column({ type: 'numeric', precision: 4, scale: 3, nullable: true })
    confidence: number | null;

    @Column({ type: 'int', nullable: true })
    page: number | null;

    @Column({ type: 'numeric', array: true, nullable: true })
    bbox: number[] | null;

    @CreateDateColumn({ type: 'timestamp', name: 'created_at' })
    createdAt: Date;

    @UpdateDateColumn({ type: 'timestamp', name: 'updated_at' })
    updatedAt: Date;

    @DeleteDateColumn({ type: 'timestamp', name: 'deleted_at', nullable: true })
    deletedAt?: Date | null;
}
