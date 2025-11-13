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
import { ShipmentDocumentEntity } from './shipment-document.entity';

@Entity('document_tables')
export class DocumentTableEntity {
    @ApiProperty()
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'uuid', name: 'document_id' })
    documentId: string;

    @ManyToOne(() => ShipmentDocumentEntity, (doc) => doc.tables, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'document_id' })
    document: ShipmentDocumentEntity;

    @Column({ type: 'text', nullable: true })
    name: string | null;

    @Column({ type: 'jsonb', nullable: true })
    rows: any;

    @Column({ type: 'boolean', nullable: true, name: 'is_accepted' })
    isAccepted: boolean | null;

    @Column({ type: 'int', nullable: true })
    page: number | null;

    @Column({ type: 'numeric', precision: 4, scale: 3, nullable: true })
    confidence: string | null;

    @CreateDateColumn({ type: 'timestamp', name: 'created_at' })
    createdAt: Date;

    @UpdateDateColumn({ type: 'timestamp', name: 'updated_at' })
    updatedAt: Date;

    @DeleteDateColumn({ type: 'timestamp', name: 'deleted_at', nullable: true })
    deletedAt?: Date | null;
}
