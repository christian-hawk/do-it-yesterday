import { ApiProperty } from '@nestjs/swagger';
import {
    Column,
    CreateDateColumn,
    DeleteDateColumn,
    Entity,
    JoinColumn,
    ManyToOne,
    OneToMany,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { ShipmentEntity } from './shipment.entity';
import { DocumentParsedFieldEntity } from './document-parsed-field.entity';
import { DocumentTableEntity } from './document-table.entity';

@Entity('shipment_documents')
export class ShipmentDocumentEntity {
    @ApiProperty()
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'uuid', name: 'shipment_id' })
    shipmentId: string;

    @ManyToOne(() => ShipmentEntity, (shipment) => shipment.documents, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'shipment_id' })
    shipment: ShipmentEntity;

    @Column({ type: 'varchar', name: 'type' })
    type: string;

    @Column({ type: 'text', name: 'filename' })
    filename: string;

    @Column({ type: 'text', nullable: true, name: 'mime_type' })
    mimeType: string | null;

    @Column({ type: 'text', nullable: true, name: 'storage_uri' })
    storageUri: string | null;

    @Column({ type: 'uuid', nullable: true, name: 'uploaded_by' })
    uploadedBy: string | null;

    @Column({ type: 'text', nullable: true, name: 'sha256' })
    sha256: string | null;

    @Column({ type: 'timestamptz', nullable: true, name: 'uploaded_at' })
    uploadedAt: Date | null;

    @Column({ type: 'timestamptz', nullable: true, name: 'parsed_at' })
    parsedAt: Date | null;

    @Column({ type: 'text', nullable: true, name: 'parse_status' })
    parseStatus: string | null; // 'Pending' | 'Parsing' | 'Parsed' | 'Failed' | 'Archived'

    @Column({ type: 'text', nullable: true, name: 'ml_job_id' })
    mlJobId: string | null;

    @Column({ type: 'text', nullable: true, name: 'ml_error_message' })
    mlErrorMessage: string | null;

    @Column({ type: 'decimal', precision: 5, scale: 4, nullable: true, name: 'confidence' })
    confidence: number | null; // Document-level confidence from ML pipeline (0-1 range)

    // When a document is replaced by a new version, this points to the replacement document.
    // Documents with replacedById set should be excluded from Review Parsed Data view,
    // but remain in the disposition for audit trail purposes.
    @Column({ type: 'uuid', nullable: true, name: 'replaced_by_id' })
    replacedById: string | null;

    @ManyToOne(() => ShipmentDocumentEntity, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'replaced_by_id' })
    replacedBy: ShipmentDocumentEntity | null;

    @ApiProperty({
        description: 'Testing category for CertificateOfAnalysis documents: RELEASE, FULL, CONFIRMATORY, IDENTITY',
        nullable: true
    })
    @Column({ type: 'varchar', length: 255, nullable: true, name: 'testing_category' })
    testingCategory: string | null;

    @CreateDateColumn({ type: 'timestamp', name: 'created_at' })
    createdAt: Date;

    @UpdateDateColumn({ type: 'timestamp', name: 'updated_at' })
    updatedAt: Date;

    @DeleteDateColumn({ type: 'timestamp', name: 'deleted_at', nullable: true })
    deletedAt?: Date | null;

    @OneToMany(() => DocumentParsedFieldEntity, (f) => f.document)
    fields: DocumentParsedFieldEntity[];

    @OneToMany(() => DocumentTableEntity, (t) => t.document)
    tables: DocumentTableEntity[];
}
