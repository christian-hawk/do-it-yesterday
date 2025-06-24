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

@Entity('annual_activities_configs')
export class AnnualActivitiesConfigEntity {
    @PrimaryGeneratedColumn('uuid')
    @ApiProperty({ description: 'Unique identifier' })
    id: string;

    @ApiProperty({ description: 'Client Information Record ID reference' })
    @Column({ type: 'uuid' })
    clientInformationRecordId: string;

    @ManyToOne(() => ClientInformationRecordEntity, (record) => record.annualActivitiesConfigs)
    @JoinColumn({ name: 'clientInformationRecordId' })
    clientInformationRecord: ClientInformationRecordEntity;

    @ApiProperty({ example: true, description: 'Is APR (Annual Product Review) required?' })
    @Column({ type: 'boolean', default: false })
    aprRequired: boolean;

    @ApiProperty({ description: 'APR coordinator contact ID' })
    @Column({ type: 'uuid', nullable: true })
    aprCoordinatorContactId: string;

    @ApiProperty({ example: 'Q4 - December annually', description: 'APR reporting period' })
    @Column({ type: 'varchar', length: 100, nullable: true })
    aprReportingPeriod: string;

    @ApiProperty({ example: true, description: 'Is self inspection required?' })
    @Column({ type: 'boolean', default: false })
    selfInspectionRequired: boolean;

    @ApiProperty({ description: 'Self inspection coordinator contact ID' })
    @Column({ type: 'uuid', nullable: true })
    selfInspectionCoordinatorContactId: string;

    @ApiProperty({ example: 'Annual inspection of 3PL warehouse', description: 'Self inspection frequency' })
    @Column({ type: 'varchar', length: 100, nullable: true })
    selfInspectionFrequency: string;

    @ApiProperty({ example: true, description: 'Is QA review required?' })
    @Column({ type: 'boolean', default: false })
    qaReviewRequired: boolean;

    @ApiProperty({ description: 'QA review coordinator contact ID' })
    @Column({ type: 'uuid', nullable: true })
    qaReviewCoordinatorContactId: string;

    @ApiProperty({ example: 'Biennial review of Quality Agreement', description: 'QA review frequency' })
    @Column({ type: 'varchar', length: 100, nullable: true })
    qaReviewFrequency: string;

    @ApiProperty({ example: true, description: 'Is annual report to Health Canada required?' })
    @Column({ type: 'boolean', default: false })
    annualReportHcRequired: boolean;

    @ApiProperty({ description: 'HC annual report contact ID' })
    @Column({ type: 'uuid', nullable: true })
    hcAnnualReportContactId: string;

    @ApiProperty({
        example: 'Annual submission to Health Canada as per regulatory requirements',
        description: 'HC annual report requirements',
    })
    @Column({ type: 'text', nullable: true })
    hcAnnualReportRequirements: string;

    @ApiProperty({ example: 'Q&C coordinates annual activities with Jazz Canada Quality team', description: 'Notes' })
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
