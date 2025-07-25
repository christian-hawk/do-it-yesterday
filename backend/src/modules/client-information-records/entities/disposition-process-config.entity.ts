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
import { DispositionProcessContactEntity } from './disposition-process-contact.entity';

@Entity('disposition_process_configs')
export class DispositionProcessConfigEntity {
    @PrimaryGeneratedColumn('uuid')
    @ApiProperty({ description: 'Unique identifier' })
    id: string;

    @ApiProperty({ description: 'Client Information Record ID reference' })
    @Column({ type: 'uuid', name: 'client_information_record_id' })
    clientInformationRecordId: string;

    @ManyToOne(() => ClientInformationRecordEntity, (record) => record.dispositionProcessConfigs)
    @JoinColumn({ name: 'client_information_record_id' })
    clientInformationRecord: ClientInformationRecordEntity;

    @OneToMany(() => DispositionProcessContactEntity, (contact) => contact.dispositionProcessConfig, { cascade: true })
    contacts: DispositionProcessContactEntity[];

    @ApiProperty({ description: 'Product ID reference' })
    @Column({ type: 'uuid', nullable: true, name: 'product_id' })
    productId: string;

    // @deprecated - Use contacts relation instead
    @ApiProperty({ description: 'QA Doc Package Provider Contact ID - DEPRECATED: Use contacts relation' })
    @Column({ type: 'uuid', nullable: true, name: 'qa_doc_package_provider_contact_id' })
    qaDocPackageProviderContactId: string;

    // @deprecated - Use contacts relation instead
    @ApiProperty({ description: 'Receiving Docs Provider Contact ID - DEPRECATED: Use contacts relation' })
    @Column({ type: 'uuid', nullable: true, name: 'receiving_docs_provider_contact_id' })
    receivingDocsProviderContactId: string;

    // @deprecated - Use contacts relation instead
    @ApiProperty({ description: 'Temp Data Logger Contact ID - DEPRECATED: Use contacts relation' })
    @Column({ type: 'uuid', nullable: true, name: 'temp_data_logger_contact_id' })
    tempDataLoggerContactId: string;

    @ApiProperty({ example: true, description: 'Is sampling required?' })
    @Column({ type: 'boolean', default: false })
    samplingRequired: boolean;

    @ApiProperty({ example: 'Sampling notes', description: 'Notes related to sampling' })
    @Column({ type: 'text', nullable: true })
    samplingNotes: string;

    @ApiProperty({ example: true, description: 'Is packaging inspection performed by Q&C?' })
    @Column({ type: 'boolean', default: false })
    packagingInspectionByQnc: boolean;

    @ApiProperty({
        example: 'Performed by Lynden as specified in Jazz Client Manual',
        description: 'Comments related to packaging inspection performed by Q&C',
    })
    @Column({ type: 'text', nullable: true })
    packagingInspectionByQncComments: string;

    @ApiProperty({ example: false, description: 'Does test sample require datalogger?' })
    @Column({ type: 'boolean', default: false })
    testSampleRequiresDatalogger: boolean;

    @ApiProperty({
        example: 'Yes, for Zepzelca & Rylaze. Jazz Ireland Logistics to arrange shipping confirmatory / ID samples',
        description: 'Comments related to test sample datalogger requirements',
    })
    @Column({ type: 'text', nullable: true })
    testSampleRequiresDataloggerComments: string;

    @ApiProperty({ example: 'samples@example.com', description: 'Email for sample requests' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    sampleRequestEmailTo: string;

    @ApiProperty({ example: 'cc1@example.com, cc2@example.com', description: 'CC emails for sample requests' })
    @Column({ type: 'varchar', length: 500, nullable: true })
    sampleRequestEmailCc: string;

    @ApiProperty({
        example: 'Release Notification: {ProductName}',
        description: 'Subject line format for release notifications',
    })
    @Column({ type: 'varchar', length: 255, nullable: true })
    releaseNotificationFormat: string;

    @ApiProperty({ example: 'approval@example.com', description: 'Email for approvals' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    approvalEmailTo: string;

    @ApiProperty({ example: 'cc1@example.com, cc2@example.com', description: 'CC emails for approvals' })
    @Column({ type: 'varchar', length: 500, nullable: true })
    approvalEmailCc: string;

    @ApiProperty({
        example: 'General assessment notes',
        description: 'General notes on disposition/assessment process',
    })
    @Column({ type: 'text', nullable: true })
    assessmentNotes: string;

    @ApiProperty({ example: 'General disposition process notes', description: 'General notes on disposition process' })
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
