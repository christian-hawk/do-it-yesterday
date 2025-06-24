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

@Entity('complaints_process_configs')
export class ComplaintsProcessConfigEntity {
    @PrimaryGeneratedColumn('uuid')
    @ApiProperty({ description: 'Unique identifier' })
    id: string;

    @ApiProperty({ description: 'Client Information Record ID reference' })
    @Column({ type: 'uuid' })
    clientInformationRecordId: string;

    @ManyToOne(() => ClientInformationRecordEntity, (record) => record.complaintsProcessConfigs)
    @JoinColumn({ name: 'clientInformationRecordId' })
    clientInformationRecord: ClientInformationRecordEntity;

    @ApiProperty({ example: false, description: 'Is QCO the responsible party for complaints?' })
    @Column({ type: 'boolean', default: false })
    qcoIsResponsibleParty: boolean;

    @ApiProperty({ example: '+1 800 520 5568', description: 'Phone for intake report system' })
    @Column({ type: 'varchar', length: 50, nullable: true })
    intakeReportPhone: string;

    @ApiProperty({ example: false, description: 'Is reconciliation check required?' })
    @Column({ type: 'boolean', default: false })
    reconciliationRequired: boolean;

    @ApiProperty({ example: 'Jazz', description: 'Entity providing investigation report' })
    @Column({ type: 'varchar', length: 100, nullable: true })
    investigationReportFrom: string;

    @ApiProperty({
        example: 'Eversana reports received through iEnvision system',
        description: 'Notes on complaint process',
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
