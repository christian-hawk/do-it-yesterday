import { ApiProperty } from '@nestjs/swagger';
import {
    Column,
    CreateDateColumn,
    Entity,
    JoinColumn,
    ManyToOne,
    OneToMany,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
    DeleteDateColumn,
} from 'typeorm';
import { ClientInformationRecordEntity } from './client-information-record.entity';
import { RecallProcessConfigSopEntity } from './recall-process-config-sop.entity';

@Entity('recall_process_configs')
export class RecallProcessConfigEntity {
    @PrimaryGeneratedColumn('uuid')
    @ApiProperty({ description: 'Unique identifier' })
    id: string;

    @ApiProperty({ description: 'Client Information Record ID reference' })
    @Column({ type: 'uuid', name: 'client_information_record_id' })
    clientInformationRecordId: string;

    @ManyToOne(() => ClientInformationRecordEntity, (record) => record.recallProcessConfigs)
    @JoinColumn({ name: 'client_information_record_id' })
    clientInformationRecord: ClientInformationRecordEntity;

    @ApiProperty({ description: 'Emergency Contact 1 ID' })
    @Column({ type: 'uuid', nullable: true, name: 'emergency_contact1_id' })
    emergencyContact1Id: string;

    @ApiProperty({ description: 'Emergency Contact 2 ID' })
    @Column({ type: 'uuid', nullable: true, name: 'emergency_contact2_id' })
    emergencyContact2Id: string;

    @ApiProperty({ description: 'Reporting to HC Contact ID' })
    @Column({ type: 'uuid', nullable: true, name: 'reporting_to_hc_contact_id' })
    reportingToHcContactId: string;

    @ApiProperty({ description: 'Follow-up to HC Contact ID' })
    @Column({ type: 'uuid', nullable: true, name: 'follow_up_to_hc_contact_id' })
    followUpToHcContactId: string;

    @ApiProperty({ description: 'Notes on recall process and procedures' })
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

    @OneToMany(() => RecallProcessConfigSopEntity, (configSop) => configSop.recallProcessConfig)
    recallProcessConfigSops: RecallProcessConfigSopEntity[];
}
