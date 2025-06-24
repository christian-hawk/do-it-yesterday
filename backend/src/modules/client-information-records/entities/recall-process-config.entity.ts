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

@Entity('recall_process_configs')
export class RecallProcessConfigEntity {
    @PrimaryGeneratedColumn('uuid')
    @ApiProperty({ description: 'Unique identifier' })
    id: string;

    @ApiProperty({ description: 'Client Information Record ID reference' })
    @Column({ type: 'uuid' })
    clientInformationRecordId: string;

    @ManyToOne(() => ClientInformationRecordEntity, (record) => record.recallProcessConfigs)
    @JoinColumn({ name: 'clientInformationRecordId' })
    clientInformationRecord: ClientInformationRecordEntity;

    @ApiProperty({ description: 'Emergency Contact 1 ID' })
    @Column({ type: 'uuid', nullable: true })
    emergencyContact1Id: string;

    @ApiProperty({ description: 'Emergency Contact 2 ID' })
    @Column({ type: 'uuid', nullable: true })
    emergencyContact2Id: string;

    @ApiProperty({ description: 'Reporting to HC Contact ID' })
    @Column({ type: 'uuid', nullable: true })
    reportingToHcContactId: string;

    @ApiProperty({ description: 'Follow-up to HC Contact ID' })
    @Column({ type: 'uuid', nullable: true })
    followUpToHcContactId: string;

    @ApiProperty({ example: 'Emergency recall procedures', description: 'Notes' })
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
