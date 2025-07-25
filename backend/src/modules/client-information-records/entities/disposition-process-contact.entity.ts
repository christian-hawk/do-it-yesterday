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
import { DispositionProcessConfigEntity } from './disposition-process-config.entity';
import { ContactEntity } from '../../contacts/entities/contact.entity';

export enum DispositionProcessContactType {
    QA_DOC_PACKAGE_PROVIDER = 'QA_DOC_PACKAGE_PROVIDER',
    RECEIVING_DOCS_PROVIDER = 'RECEIVING_DOCS_PROVIDER',
    TEMP_DATA_LOGGER = 'TEMP_DATA_LOGGER',
}

@Entity('disposition_process_contacts')
export class DispositionProcessContactEntity {
    @PrimaryGeneratedColumn('uuid')
    @ApiProperty({ description: 'Unique identifier' })
    id: string;

    @ApiProperty({ description: 'Disposition Process Config ID reference' })
    @Column({ type: 'uuid', name: 'disposition_process_config_id' })
    dispositionProcessConfigId: string;

    @ManyToOne(() => DispositionProcessConfigEntity, (config) => config.contacts, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'disposition_process_config_id' })
    dispositionProcessConfig: DispositionProcessConfigEntity;

    @ApiProperty({ description: 'Contact ID reference' })
    @Column({ type: 'uuid', name: 'contact_id' })
    contactId: string;

    @ManyToOne(() => ContactEntity, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'contact_id' })
    contact: ContactEntity;

    @ApiProperty({
        description: 'Type of contact role',
        enum: DispositionProcessContactType,
        example: DispositionProcessContactType.QA_DOC_PACKAGE_PROVIDER,
    })
    @Column({
        type: 'enum',
        enum: DispositionProcessContactType,
        name: 'contact_type',
    })
    contactType: DispositionProcessContactType;

    @ApiProperty({ description: 'Creation date' })
    @CreateDateColumn()
    createdAt: Date;

    @ApiProperty({ description: 'Last update date' })
    @UpdateDateColumn()
    updatedAt: Date;

    @ApiProperty({ description: 'Timestamp when the record was deleted (soft delete)' })
    @DeleteDateColumn({ type: 'timestamp', nullable: true })
    deletedAt: Date | null;
}
