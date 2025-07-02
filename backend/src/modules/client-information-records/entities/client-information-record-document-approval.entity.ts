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
import { ClientInformationRecordEntity } from './client-information-record.entity';

@Entity('client_information_record_document_approvals')
export class ClientInformationRecordDocumentApprovalEntity {
    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'Unique identifier' })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({ description: 'Foreign key to Client Information Records' })
    @Column({ type: 'uuid', name: 'client_information_record_id' })
    clientInformationRecordId: string;

    @ManyToOne(() => ClientInformationRecordEntity, (clientRecord) => clientRecord.documentApprovals)
    @JoinColumn({ name: 'client_information_record_id' })
    clientInformationRecord: ClientInformationRecordEntity;

    @ApiProperty({ description: 'Digital signature reference' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    signedBy: string;

    @ApiProperty({ example: 'John Doe', description: 'Name of the signer' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    signerName: string;

    @ApiProperty({ description: 'Reason for signing' })
    @Column({ type: 'text', nullable: true })
    signingReason: string;

    @ApiProperty({ description: 'Timestamp of signing' })
    @Column({ type: 'timestamp', nullable: true })
    signingTime: Date;

    @ApiProperty({ description: 'Hash or ID from DocuSign' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    signatureHash: string;

    @ApiProperty({ description: 'Timestamp when the record was created' })
    @CreateDateColumn({ type: 'timestamp' })
    createdAt: Date;

    @ApiProperty({ description: 'Timestamp when the record was last updated' })
    @UpdateDateColumn({ type: 'timestamp' })
    updatedAt: Date;
}
