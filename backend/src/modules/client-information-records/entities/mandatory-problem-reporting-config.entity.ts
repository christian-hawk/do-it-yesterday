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

    @ApiProperty({ example: 'Jazz Pharmaceuticals', description: 'Assessment Organization Name' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    assessmentOrganization: string;

    @ApiProperty({ example: 'assessment@example.com', description: 'Email for assessment company' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    assessmentEmail: string;

    @ApiProperty({ example: 'Q&C', description: 'Reporting to HC Organization Name' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    reportingToHCOrganization: string;

    @ApiProperty({ example: 'hc.reports@example.com', description: 'Email for reporting to HC' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    reportingToHCEmail: string;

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
