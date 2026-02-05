import { ApiProperty } from '@nestjs/swagger';
import {
    Column,
    CreateDateColumn,
    Entity,
    OneToMany,
    ManyToMany,
    ManyToOne,
    JoinTable,
    JoinColumn,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
    DeleteDateColumn,
} from 'typeorm';
import { ServicesProvidedType, DocumentControlType } from '@qc/shared/enums';
import { ClientInformationRecordLicensableActivityEntity } from './client-information-record-licensable-activity.entity';
import { ClientInformationRecordGeneralOverviewEntity } from './client-information-record-general-overview.entity';
import { ClientInformationRecordDocumentApprovalEntity } from './client-information-record-document-approval.entity';
import { ClientInformationRecordProductStorageEntity } from './client-information-record-product-storage.entity';

import { HcLotReleaseConfigEntity } from './hc-lot-release-config.entity';
import { DispositionProcessConfigEntity } from './disposition-process-config.entity';
import { ComplaintsProcessConfigEntity } from './complaints-process-config.entity';
import { PvProcessConfigEntity } from './pv-process-config.entity';
import { RecallProcessConfigEntity } from './recall-process-config.entity';
import { TempExcursionPostReleaseConfigEntity } from './temp-excursion-post-release-config.entity';
import { ReturnsProcessConfigEntity } from './returns-process-config.entity';
import { DestructionProcessConfigEntity } from './destruction-process-config.entity';
import { MedicalDeviceReleaseConfigEntity } from './medical-device-release-config.entity';
import { MandatoryProblemReportingConfigEntity } from './mandatory-problem-reporting-config.entity';
import { ShippingProcessConfigEntity } from './shipping-process-config.entity';
import { RegulatoryDetailsEntity } from './regulatory-details.entity';
import { ProductEntity } from '@qc/modules/products/entities';
import { WarehouseDetailsEntity } from '@qc/modules/warehouses/entities';
import { OrganizationEntity } from '@qc/modules/organizations/entities';
import { UserEntity } from '@qc/modules/users/entities';

@Entity('client_information_records')
export class ClientInformationRecordEntity {
    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'Unique identifier' })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({ example: 'QR-043-5', description: 'Document identifier' })
    @Column({ type: 'varchar', length: 50 })
    documentNumber: string;

    @ApiProperty({ example: 'ACME Pharmaceuticals Canada Inc.', description: 'Name of the client' })
    @Column({ type: 'varchar', length: 255 })
    clientName: string;

    @ApiProperty({ example: '123 Business Parkway, Suite 400, Toronto', description: 'Address of the client' })
    @Column({ type: 'text', nullable: true })
    clientAddress: string;

    @ApiProperty({ example: 'www.acmepharma.com/canada/', description: 'Website of the client' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    clientWebsite: string;

    @ApiProperty({ description: 'Market Authorization Holder (MAH)' })
    @Column({ type: 'boolean', nullable: true, name: 'mah_holder' })
    mahHolder: boolean | null;

    @ApiProperty({ description: 'Effective date of the record' })
    @Column({ type: 'date' })
    asOfDate: Date;

    @ApiProperty({
        enum: ServicesProvidedType,
        example: ServicesProvidedType.QCO_SERVICES,
        description: 'Type of service provided by Q&C Services',
    })
    @Column({
        type: 'enum',
        enum: ServicesProvidedType,
        enumName: 'services_provided_type_enum',
        nullable: true,
        name: 'services_provided_by_qc',
    })
    servicesProvidedByQc: ServicesProvidedType;

    @ApiProperty({ description: 'General notes from overview' })
    @Column({ type: 'text', nullable: true })
    generalOverviewNotes: string;

    @ApiProperty({
        enum: DocumentControlType,
        example: DocumentControlType.HARD_COPY,
        description: 'Document control delivery preference',
    })
    @Column({
        type: 'enum',
        enum: DocumentControlType,
        enumName: 'document_control_type_enum',
        nullable: true,
        name: 'document_control_to_client',
    })
    documentControlToClient: DocumentControlType;

    @ApiProperty({ description: 'Reference number for the Client Quality Manual' })
    @Column({ type: 'varchar', length: 50, nullable: true, name: 'client_quality_manual_reference_number' })
    clientQualityManualReferenceNumber: string;

    @ApiProperty({ description: 'SOP training provided' })
    @Column({ type: 'boolean', default: false, name: 'sop_training_provided' })
    sopTrainingProvided: boolean;

    @ApiProperty({ description: 'SOP training delivered electronically' })
    @Column({ type: 'boolean', default: false, name: 'sop_training_delivery_electronically' })
    sopTrainingDeliveryElectronically: boolean;

    @ApiProperty({ description: 'SOP training delivered onsite' })
    @Column({ type: 'boolean', default: false, name: 'sop_training_delivery_onsite' })
    sopTrainingDeliveryOnsite: boolean;

    @ApiProperty({ description: 'Who sends/arranges the training' })
    @Column({ type: 'varchar', length: 255, nullable: true, name: 'sop_training_arranged_by' })
    sopTrainingArrangedBy: string;

    @ApiProperty({ description: 'GMP training provided' })
    @Column({ type: 'boolean', default: false, name: 'gmp_training_provided' })
    gmpTrainingProvided: boolean;

    @ApiProperty({ description: 'GMP training delivered electronically' })
    @Column({ type: 'boolean', default: false, name: 'gmp_training_delivery_electronically' })
    gmpTrainingDeliveryElectronically: boolean;

    @ApiProperty({ description: 'GMP training delivered onsite' })
    @Column({ type: 'boolean', default: false, name: 'gmp_training_delivery_onsite' })
    gmpTrainingDeliveryOnsite: boolean;

    @ApiProperty({ description: 'Who sends/arranges the GMP training' })
    @Column({ type: 'varchar', length: 255, nullable: true, name: 'gmp_training_arranged_by' })
    gmpTrainingArrangedBy: string;

    @ApiProperty({ description: 'Document Control Contact ID' })
    @Column({ type: 'uuid', nullable: true, name: 'document_control_to_client_contact_id' })
    documentControlToClientContactId: string;

    @ManyToMany(() => ProductEntity)
    @JoinTable({
        name: 'client_information_record_products',
        joinColumn: { name: 'client_information_record_id', referencedColumnName: 'id' },
        inverseJoinColumn: { name: 'product_id', referencedColumnName: 'id' },
    })
    products: ProductEntity[];

    @ManyToMany(() => OrganizationEntity)
    @JoinTable({
        name: 'client_information_record_organizations',
        joinColumn: { name: 'client_information_record_id', referencedColumnName: 'id' },
        inverseJoinColumn: { name: 'organization_id', referencedColumnName: 'id' },
    })
    organizations: OrganizationEntity[];

    @ApiProperty({
        description: 'Users who have access to this client information record',
        type: () => UserEntity,
        isArray: true,
    })
    @ManyToMany(() => UserEntity, (user) => user.accessibleClients)
    accessibleUsers: UserEntity[];

    @OneToMany(() => ClientInformationRecordLicensableActivityEntity, (activity) => activity.clientInformationRecord)
    licensableActivities: ClientInformationRecordLicensableActivityEntity[];

    @OneToMany(() => ClientInformationRecordGeneralOverviewEntity, (overview) => overview.clientInformationRecord)
    generalOverview: ClientInformationRecordGeneralOverviewEntity[];

    @OneToMany(() => ClientInformationRecordDocumentApprovalEntity, (approval) => approval.clientInformationRecord)
    documentApprovals: ClientInformationRecordDocumentApprovalEntity[];

    @OneToMany(() => ClientInformationRecordProductStorageEntity, (storage) => storage.clientInformationRecord)
    productStorageConfigs: ClientInformationRecordProductStorageEntity[];

    @OneToMany(() => HcLotReleaseConfigEntity, (config) => config.clientInformationRecord)
    hcLotReleaseConfigs: HcLotReleaseConfigEntity[];

    @OneToMany(() => DispositionProcessConfigEntity, (config) => config.clientInformationRecord)
    dispositionProcessConfigs: DispositionProcessConfigEntity[];

    @OneToMany(() => ComplaintsProcessConfigEntity, (config) => config.clientInformationRecord)
    complaintsProcessConfigs: ComplaintsProcessConfigEntity[];

    @OneToMany(() => PvProcessConfigEntity, (config) => config.clientInformationRecord)
    pvProcessConfigs: PvProcessConfigEntity[];

    @OneToMany(() => RecallProcessConfigEntity, (config) => config.clientInformationRecord)
    recallProcessConfigs: RecallProcessConfigEntity[];

    @OneToMany(() => TempExcursionPostReleaseConfigEntity, (config) => config.clientInformationRecord)
    tempExcursionPostReleaseConfigs: TempExcursionPostReleaseConfigEntity[];

    @OneToMany(() => ReturnsProcessConfigEntity, (config) => config.clientInformationRecord)
    returnsProcessConfigs: ReturnsProcessConfigEntity[];

    @OneToMany(() => DestructionProcessConfigEntity, (config) => config.clientInformationRecord)
    destructionProcessConfigs: DestructionProcessConfigEntity[];

    @OneToMany(() => MedicalDeviceReleaseConfigEntity, (config) => config.clientInformationRecord)
    medicalDeviceReleaseConfigs: MedicalDeviceReleaseConfigEntity[];

    @OneToMany(() => MandatoryProblemReportingConfigEntity, (config) => config.clientInformationRecord)
    mandatoryProblemReportingConfigs: MandatoryProblemReportingConfigEntity[];

    @OneToMany(() => RegulatoryDetailsEntity, (details) => details.clientInformationRecord)
    regulatoryDetails: RegulatoryDetailsEntity[];

    @OneToMany(() => WarehouseDetailsEntity, (details) => details.clientInformationRecordId)
    warehouseDetails: WarehouseDetailsEntity[];

    @ApiProperty({ description: 'Major version number' })
    @Column({ type: 'integer', name: 'version_major', default: 1 })
    versionMajor: number;

    @ApiProperty({ description: 'Minor version number' })
    @Column({ type: 'integer', name: 'version_minor', default: 0 })
    versionMinor: number;

    @ApiProperty({ description: 'Version string (computed)' })
    @Column({ type: 'varchar', length: 20, name: 'version_string', generatedType: 'STORED', asExpression: 'version_major || \'.\' || version_minor' })
    versionString: string;


    @ApiProperty({ description: 'Previous version ID' })
    @Column({ type: 'uuid', nullable: true, name: 'previous_version_id' })
    previousVersionId: string;

    @ManyToOne(() => ClientInformationRecordEntity)
    @JoinColumn({ name: 'previous_version_id' })
    previousVersion: ClientInformationRecordEntity;

    @ApiProperty({ description: 'Timestamp when this version was created' })
    @Column({ type: 'timestamp', name: 'version_created_at', default: () => 'NOW()' })
    versionCreatedAt: Date;

    @ApiProperty({ description: 'User who created this version' })
    @Column({ type: 'uuid', nullable: true, name: 'version_created_by' })
    versionCreatedBy: string;

    @ManyToOne(() => UserEntity)
    @JoinColumn({ name: 'version_created_by' })
    versionCreator: UserEntity;

    @ApiProperty({ description: 'Timestamp when the record was created' })
    @CreateDateColumn({ type: 'timestamp' })
    createdAt: Date;

    @ApiProperty({ description: 'Timestamp when the record was last updated' })
    @UpdateDateColumn({ type: 'timestamp' })
    updatedAt: Date;

    @ApiProperty({ description: 'Timestamp when the record was deleted (soft delete)' })
    @DeleteDateColumn({ type: 'timestamp', nullable: true })
    deletedAt: Date | null;
}
