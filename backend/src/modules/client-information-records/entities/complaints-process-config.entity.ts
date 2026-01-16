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
    OneToMany,
} from 'typeorm';
import { ClientInformationRecordEntity } from './client-information-record.entity';
import { ComplaintsProcessConfigSopEntity } from './complaints-process-config-sop.entity';

@Entity('complaints_process_configs')
export class ComplaintsProcessConfigEntity {
    @PrimaryGeneratedColumn('uuid')
    @ApiProperty({ description: 'Unique identifier' })
    id: string;

    @ApiProperty({ description: 'Client Information Record ID reference' })
    @Column({ type: 'uuid', name: 'client_information_record_id' })
    clientInformationRecordId: string;

    @ManyToOne(() => ClientInformationRecordEntity, (record) => record.complaintsProcessConfigs)
    @JoinColumn({ name: 'client_information_record_id' })
    clientInformationRecord: ClientInformationRecordEntity;

    @ApiProperty({ description: 'Intake Report Organization ID' })
    @Column({ type: 'uuid', nullable: true, name: 'intake_report_organization_id' })
    intakeReportOrganizationId: string;

    @ApiProperty({ example: 'intake@example.com', description: 'Email for intake report system' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    intakeReportEmail: string;

    @ApiProperty({ example: '+1 800 520 5568', description: 'Phone for intake report system' })
    @Column({ type: 'varchar', length: 50, nullable: true })
    intakeReportPhone: string;

    @ApiProperty({ example: 'first@example.com', description: 'Email where intake is first sent' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    firstProvidedToEmail: string;

    @ApiProperty({ example: 'qnc.receives@example.com', description: 'Email Q&C receives from' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    qncReceivesFromEmail: string;

    @ApiProperty({ example: 'qnc.sends@example.com', description: 'Email Q&C sends to' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    qncSendsToEmail: string;

    @ApiProperty({ example: false, description: 'Is reconciliation check required?' })
    @Column({ type: 'boolean', default: false })
    reconciliationRequired: boolean;

    @ApiProperty({ example: 'Weekly', description: 'Reconciliation frequency (Weekly, Monthly)' })
    @Column({ type: 'varchar', length: 50, nullable: true })
    reconciliationFrequency: string;

    @ApiProperty({ example: 'Jazz', description: 'Entity providing investigation report' })
    @Column({ type: 'varchar', length: 100, nullable: true })
    investigationReportFrom: string;

    @ApiProperty({ description: 'Number of days from Day 0 until Investigation Report Expected (outlined in QTA).' })
    @Column({ type: 'integer', nullable: true, name: 'investigation_report_due_days' })
    investigationReportDueDays: number;

    @ApiProperty({ description: 'Number of days to set Project Due date in Zen (report day + 15 business days).' })
    @Column({ type: 'integer', nullable: true, name: 'zen_project_due_days' })
    zenProjectDueDays: number;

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

    @OneToMany(() => ComplaintsProcessConfigSopEntity, (configSop) => configSop.complaintsProcessConfig)
    complaintsProcessConfigSops: ComplaintsProcessConfigSopEntity[];
}
