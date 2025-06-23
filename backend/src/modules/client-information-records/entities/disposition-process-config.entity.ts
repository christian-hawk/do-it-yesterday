import { ApiProperty } from '@nestjs/swagger';
import {
    Column,
    CreateDateColumn,
    Entity,
    JoinColumn,
    ManyToOne,
    OneToOne,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
    DeleteDateColumn,
} from 'typeorm';
import { ClientInformationRecordEntity } from './client-information-record.entity';

@Entity('disposition_process_configs')
export class DispositionProcessConfigEntity {
    @PrimaryGeneratedColumn('uuid')
    @ApiProperty({ description: 'Unique identifier' })
    id: string;

    @ApiProperty({ description: 'Client Information Record ID reference' })
    @Column({ type: 'uuid' })
    clientInformationRecordId: string;

    @ManyToOne(() => ClientInformationRecordEntity, (record) => record.dispositionProcessConfigs)
    @JoinColumn({ name: 'clientInformationRecordId' })
    clientInformationRecord: ClientInformationRecordEntity;

    @ApiProperty({ description: 'Product ID reference' })
    @Column({ type: 'uuid', nullable: true })
    productId: string;

    @ApiProperty({ description: 'QA Doc Package Provider Contact ID' })
    @Column({ type: 'uuid', nullable: true })
    qaDocPackageProviderContactId: string;

    @ApiProperty({ description: 'Receiving Docs Provider Contact ID' })
    @Column({ type: 'uuid', nullable: true })
    receivingDocsProviderContactId: string;

    @ApiProperty({ description: 'Temp Data Logger Contact ID' })
    @Column({ type: 'uuid', nullable: true })
    tempDataLoggerContactId: string;

    @ApiProperty({ example: false, description: 'Requires client action plan' })
    @Column({ type: 'boolean', default: false })
    requiresClientActionPlan: boolean;

    @ApiProperty({ example: true, description: 'Requires QCO disposition' })
    @Column({ type: 'boolean', default: true })
    requiresQcoDisposition: boolean;

    @ApiProperty({ example: false, description: 'Requires client disposition' })
    @Column({ type: 'boolean', default: false })
    requiresClientDisposition: boolean;

    @ApiProperty({ example: true, description: 'Is sampling required?' })
    @Column({ type: 'boolean', default: false })
    samplingRequired: boolean;

    @ApiProperty({ example: 'Sampling notes', description: 'Notes related to sampling' })
    @Column({ type: 'text', nullable: true })
    samplingNotes: string;

    @ApiProperty({ example: true, description: 'Is packaging inspection performed by Q&C?' })
    @Column({ type: 'boolean', default: false })
    packagingInspectionByQnc: boolean;

    @ApiProperty({ example: false, description: 'Does test sample require datalogger?' })
    @Column({ type: 'boolean', default: false })
    testSampleRequiresDatalogger: boolean;

    @ApiProperty({ example: 'samples@example.com', description: 'Email for sample requests' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    sampleRequestEmailTo: string;

    @ApiProperty({ example: 'cc1@example.com, cc2@example.com', description: 'CC emails for sample requests' })
    @Column({ type: 'varchar', length: 500, nullable: true })
    sampleRequestEmailCc: string;

    @ApiProperty({ example: 'Release Notification: {ProductName}', description: 'Subject line format' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    releaseNotificationFormat: string;

    @ApiProperty({ example: 'approval@example.com', description: 'Email for approvals' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    approvalEmailTo: string;

    @ApiProperty({ example: 'cc1@example.com, cc2@example.com', description: 'CC emails for approvals' })
    @Column({ type: 'varchar', length: 500, nullable: true })
    approvalEmailCc: string;

    @ApiProperty({ example: 'General assessment notes', description: 'Notes on disposition/assessment process' })
    @Column({ type: 'text', nullable: true })
    assessmentNotes: string;

    @ApiProperty({ example: 'Follow SOP-123', description: 'Notes' })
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
