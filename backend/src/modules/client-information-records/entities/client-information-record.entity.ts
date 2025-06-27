import { ApiProperty } from '@nestjs/swagger';
import {
    Column,
    CreateDateColumn,
    Entity,
    OneToMany,
    ManyToMany,
    JoinTable,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
    DeleteDateColumn,
} from 'typeorm';
import { ClientInformationRecordLicensableActivityEntity } from './client-information-record-licensable-activity.entity';
import { ClientInformationRecordGeneralOverviewEntity } from './client-information-record-general-overview.entity';
import { ClientInformationRecordDocumentApprovalEntity } from './client-information-record-document-approval.entity';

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
import { ProductEntity } from '@qc/modules/products/entities';
import { OrganizationEntity } from '@qc/modules/organizations/entities';

@Entity('client_information_records')
export class ClientInformationRecordEntity {
    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'Unique identifier' })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({ example: 'QR-043-5', description: 'Document identifier' })
    @Column({ type: 'varchar', length: 50, unique: true })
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

    @ApiProperty({ description: 'Effective date of the record' })
    @Column({ type: 'date' })
    asOfDate: Date;

    @ApiProperty({
        example: 'QCO_SERVICES',
        description: 'Type of service provided by Q&C Services',
        enum: ['QCO_SERVICES', 'QA_REGULATORY_SUPPORT', 'FULL_REGULATORY_COMPLIANCE', 'CUSTOM_SERVICES']
    })
    @Column({ type: 'enum', enum: ['QCO_SERVICES', 'QA_REGULATORY_SUPPORT', 'FULL_REGULATORY_COMPLIANCE', 'CUSTOM_SERVICES'], nullable: true })
    servicesProvidedByQc: string;

    @ApiProperty({ description: 'General notes from overview' })
    @Column({ type: 'text', nullable: true })
    generalOverviewNotes: string;

    @ApiProperty({ example: 'QM-DOC-12345', description: 'Reference to Client Quality Manual' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    qualityManualRef: string;

    @ApiProperty({ 
        example: 'THIRD_PARTY_WAREHOUSE', 
        description: 'Product storage type from General Overview',
        enum: ['DIRECT_SHIP', 'THIRD_PARTY_WAREHOUSE', 'OWN_WAREHOUSE']
    })
    @Column({ type: 'enum', enum: ['DIRECT_SHIP', 'THIRD_PARTY_WAREHOUSE', 'OWN_WAREHOUSE'], nullable: true, name: 'product_storage_type' })
    productStorageType: string;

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

    @OneToMany(() => ClientInformationRecordLicensableActivityEntity, (activity) => activity.clientInformationRecord)
    licensableActivities: ClientInformationRecordLicensableActivityEntity[];

    @OneToMany(() => ClientInformationRecordGeneralOverviewEntity, (overview) => overview.clientInformationRecord)
    generalOverview: ClientInformationRecordGeneralOverviewEntity[];

    @OneToMany(() => ClientInformationRecordDocumentApprovalEntity, (approval) => approval.clientInformationRecord)
    documentApprovals: ClientInformationRecordDocumentApprovalEntity[];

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
