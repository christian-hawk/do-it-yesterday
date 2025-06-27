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

@Entity('mandatory_problem_reporting_configs')
export class MandatoryProblemReportingConfigEntity {
    @PrimaryGeneratedColumn('uuid')
    @ApiProperty({ description: 'Unique identifier' })
    id: string;

    @ApiProperty({ description: 'Client Information Record ID reference' })
    @Column({ type: 'uuid', name: 'client_information_record_id' })
    clientInformationRecordId: string;

    @ManyToOne(() => ClientInformationRecordEntity, (record) => record.mandatoryProblemReportingConfigs)
    @JoinColumn({ name: 'client_information_record_id' })
    clientInformationRecord: ClientInformationRecordEntity;

    @ApiProperty({ description: 'Company Doing Assessment Organization ID' })
    @Column({ type: 'uuid', nullable: true, name: 'company_doing_assessment_id' })
    companyDoingAssessmentId: string;

    @ApiProperty({ example: 'assessment@example.com', description: 'Email for assessment company' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    assessmentEmail: string;

    @ApiProperty({ description: 'Company Responsible for Reporting Organization ID' })
    @Column({ type: 'uuid', nullable: true, name: 'company_responsible_for_reporting_id' })
    companyResponsibleForReportingId: string;

    @ApiProperty({ example: 'reporting@example.com', description: 'Email for reporting company' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    reportingEmail: string;

    @ApiProperty({ example: 'Process notes', description: 'Notes on the process' })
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
