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
import { ClientInformationRecordEntity } from './client-information-record.entity';

@Entity('medical_device_release_configs')
export class MedicalDeviceReleaseConfigEntity {
    @PrimaryGeneratedColumn('uuid')
    @ApiProperty({ description: 'Unique identifier' })
    id: string;

    @ApiProperty({ description: 'Client Information Record ID reference' })
    @Column({ type: 'uuid', name: 'client_information_record_id' })
    clientInformationRecordId: string;

    @ManyToOne(() => ClientInformationRecordEntity, (record) => record.medicalDeviceReleaseConfigs)
    @JoinColumn({ name: 'client_information_record_id' })
    clientInformationRecord: ClientInformationRecordEntity;

    @ApiProperty({ required: false, example: 'Class II', description: 'Device class' })
    @Column({ type: 'varchar', length: 50, nullable: true })
    deviceClass?: string;

    @ApiProperty({ example: false, description: 'Are medical devices received into quarantine?' })
    @Column({ type: 'boolean', default: false })
    receivedIntoQuarantine: boolean;

    @ApiProperty({ example: false, description: 'Is verification by QC required?' })
    @Column({ type: 'boolean', default: false })
    verificationByQcRequired: boolean;

    @ApiProperty({ example: false, description: 'Is destruction approved by QC?' })
    @Column({ type: 'boolean', default: false })
    destructionApprovedByQc: boolean;

    @ApiProperty({
        example: 'N/A - Not applicable for Jazz products',
        description: 'Notes on medical device release process',
    })
    @Column({ type: 'text', nullable: true })
    notes: string;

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
