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
import { OrganizationEntity } from '@qc/modules/organizations/entities';
import { UserEntity } from '@qc/modules/users/entities';
import { ProductOrganizationRoleEntity } from './product-organization-role.entity';
import { ProductTestingRequirementsEntity } from './product-testing-requirements.entity';
import { ProductSampleRequirementsEntity } from './product-sample-requirements.entity';
import { ProductPreservativeEntity } from './product-preservative.entity';
import { ProductProcessValidationEntity } from './product-process-validation.entity';
import { SpecificationsEntity } from './specifications.entity';
import { PackagingComponentsEntity } from './packaging-components.entity';
import { ChangeControlFormsEntity } from './change-control-forms.entity';
import { DeviationsEntity } from './deviations.entity';
import { BatchRecordsEntity } from './batch-records.entity';
import { DosageForm, SizeUnit, Schedule, DiscontinuationStatus } from '@qc/shared/enums';

@Entity('products')
export class ProductEntity {
    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'Unique identifier' })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({ example: 'MediProduct', description: 'Official name of the product' })
    @Column({ type: 'varchar', length: 255, name: 'product_name' })
    productName: string;

    @ApiProperty({ example: 'MPD-123', description: 'Alternate name or research code' })
    @Column({ type: 'varchar', length: 255, nullable: true, name: 'alternate_name' })
    alternateName: string;

    @ApiProperty({ example: 'ALV-00009', description: 'Client internal product number' })
    @Column({ type: 'varchar', length: 100, nullable: true, name: 'client_product_number' })
    clientProductNumber: string;

    @ApiProperty({ example: '100487', description: 'Fabricator internal product number', nullable: true })
    @Column({ type: 'varchar', length: 256, nullable: true, name: 'product_item_code' })
    productItemCode: string;

    @ApiProperty({ example: 'Yes', description: 'MRA status', nullable: true })
    @Column({ type: 'varchar', length: 256, nullable: true, name: 'mra_status' })
    mraStatus: string;

    @ApiProperty({ example: 'No', description: 'PICS status', nullable: true })
    @Column({ type: 'varchar', length: 256, nullable: true, name: 'pics_status' })
    picsStatus: string;

    @ApiProperty({ example: 10, description: 'Product size value' })
    @Column({ type: 'int', nullable: true, name: 'size' })
    size: number;

    @ApiProperty({ example: 'ML', description: 'Product size unit' })
    @Column({ type: 'enum', enum: SizeUnit, nullable: true, name: 'size_unit' })
    sizeUnit: SizeUnit;

    @ApiProperty({ example: 'LIQUID', description: 'Product dosage form' })
    @Column({ type: 'enum', enum: DosageForm, nullable: true, name: 'dosage_form' })
    dosageForm: DosageForm;

    @ApiProperty({ example: '02242893', description: 'Drug Identification Number' })
    @Column({ type: 'varchar', length: 50, nullable: true, name: 'din' })
    din: string;

    @ApiProperty({ example: '80025550', description: 'Natural Product Number' })
    @Column({ type: 'varchar', length: 50, nullable: true, name: 'npn' })
    npn: string;

    @ApiProperty({ example: 'Lactic acid 10%, Urea 20%', description: 'List of active ingredients and strengths' })
    @Column({ type: 'text', nullable: true, name: 'active_ingredients' })
    activeIngredients: string;

    @ApiProperty({ example: '80mg/ml (200 mg/2.5 mL)', description: 'Dosage strength and concentration' })
    @Column({ type: 'text', nullable: true, name: 'dosage_strength' })
    dosageStrength: string;

    @ApiProperty({ example: 30, description: 'Shelf life in months' })
    @Column({ type: 'int', nullable: true, name: 'shelf_life_months' })
    shelfLifeMonths: number;

    @ApiProperty({ example: 'OTC', description: 'Product schedule' })
    @Column({ type: 'enum', enum: Schedule, nullable: true, name: 'schedule' })
    schedule: Schedule;

    @ApiProperty({ example: '2 to 25°C. Product can be refrigerated', description: 'Storage conditions as per label' })
    @Column({ type: 'varchar', length: 255, nullable: true, name: 'labelled_storage_conditions' })
    labelledStorageConditions: string;

    @ApiProperty({ description: 'Marketing Authorization Holder' })
    @Column({ type: 'uuid', nullable: true, name: 'mah_organization_id' })
    mahOrganizationId: string;

    @ManyToOne(() => OrganizationEntity)
    @JoinColumn({ name: 'mah_organization_id' })
    mahOrganization: OrganizationEntity;

    @ApiProperty({ example: 'DO NOT RELEASE CCF-73', description: 'Notes on current status' })
    @Column({ type: 'text', nullable: true, name: 'current_status_notes' })
    currentStatusNotes: string;

    @ApiProperty({ example: 'Full text description of the Unique Identifier Certificate.', nullable: true })
    @Column({ type: 'text', nullable: true, name: 'uic_description' })
    uicDescription: string;

    @ApiProperty({ example: '2025-01-15', description: 'Expiry date for the Unique Identifier Certificate.', nullable: true })
    @Column({ type: 'date', nullable: true, name: 'uic_expiry' })
    uicExpiry: Date;

    @ApiProperty({ example: true, description: 'QC GVP responsible for PV', nullable: true })
    @Column({ type: 'boolean', nullable: true, name: 'qc_gvp_responsible_for_pv' })
    qcGvpResponsibleForPv: boolean;

    @ApiProperty({ example: true, description: 'QC Regulatory responsible for product lifecycle', nullable: true })
    @Column({ type: 'boolean', nullable: true, name: 'qc_regulatory_responsible_for_product_lifecycle' })
    qcRegulatoryResponsibleForProductLifecycle: boolean;

    @ApiProperty({ example: 'DISCONTINUED', description: 'Discontinuation status' })
    @Column({ type: 'enum', enum: DiscontinuationStatus, nullable: true, name: 'discontinuation_status' })
    discontinuationStatus: DiscontinuationStatus;

    @ApiProperty({ description: 'Notes on product discontinuation/status' })
    @Column({ type: 'text', nullable: true, name: 'discontinuation_notes' })
    discontinuationNotes: string;

    @ApiProperty({ example: '735005284376', description: 'Universal Product Code or GTIN' })
    @Column({ type: 'varchar', length: 50, nullable: true, name: 'upc_gtin' })
    upcGtin: string;

    @ApiProperty({ example: '550 kg, 800 kg, 1600 kg', description: 'Common batch sizes for this product' })
    @Column({ type: 'text', nullable: true, name: 'batch_sizes' })
    batchSizes: string;

    @ApiProperty({ example: 'ON HOLD OCT 7, 2015 at warehouse', description: 'Details if product is on hold' })
    @Column({ type: 'text', nullable: true, name: 'on_hold_details' })
    onHoldDetails: string;

    @ApiProperty({ example: false, description: 'Flag if product entry refers to reworked material' })
    @Column({ type: 'boolean', default: false, name: 'is_reworked' })
    isReworked: boolean;

    @ApiProperty({ example: 'Reworked at Promag', description: 'Details if reworked' })
    @Column({ type: 'text', nullable: true, name: 'rework_details' })
    reworkDetails: string;

    @ApiProperty({ description: 'Reference to original product if this is a rework' })
    @Column({ type: 'uuid', nullable: true, name: 'original_product_id' })
    originalProductId: string;

    @ManyToOne(() => ProductEntity)
    @JoinColumn({ name: 'original_product_id' })
    originalProduct: ProductEntity;

    @ApiProperty({ description: 'Notes on HC approval and launch dates' })
    @Column({ type: 'text', nullable: true, name: 'approval_launch_notes' })
    approvalLaunchNotes: string;

    @ApiProperty({
        example: 'Product needs to be shipped under controlled conditions',
        description: 'General comments field',
    })
    @Column({ type: 'text', nullable: true, name: 'general_comments' })
    generalComments: string;

    @ApiProperty({ example: 'John Smith', description: 'User who last updated this record' })
    @Column({ type: 'varchar', length: 100, nullable: true, name: 'last_updated_by' })
    lastUpdatedBy: string;

    @OneToMany(() => ProductOrganizationRoleEntity, (productOrganizationRole) => productOrganizationRole.product, {
        cascade: true,
    })
    productOrganizationRoles: ProductOrganizationRoleEntity[];

    @OneToMany(() => ProductTestingRequirementsEntity, (testingRequirement) => testingRequirement.product, {
        cascade: true,
    })
    testingRequirements: ProductTestingRequirementsEntity[];

    @OneToMany(() => ProductSampleRequirementsEntity, (sampleRequirement) => sampleRequirement.product, {
        cascade: true,
    })
    sampleRequirements: ProductSampleRequirementsEntity[];

    @OneToMany(() => ProductPreservativeEntity, (preservative: ProductPreservativeEntity) => preservative.product, {
        cascade: true,
    })
    preservatives: ProductPreservativeEntity[];

    @OneToMany(
        () => ProductProcessValidationEntity,
        (processValidation: ProductProcessValidationEntity) => processValidation.product,
        {
            cascade: true,
        },
    )
    processValidations: ProductProcessValidationEntity[];

    @OneToMany(() => SpecificationsEntity, (specification) => specification.product, { cascade: true })
    specifications: SpecificationsEntity[];

    @OneToMany(() => PackagingComponentsEntity, (packagingComponent) => packagingComponent.product, { cascade: true })
    packagingComponents: PackagingComponentsEntity[];

    @OneToMany(() => ChangeControlFormsEntity, (changeControlForm) => changeControlForm.product, { cascade: true })
    changeControlForms: ChangeControlFormsEntity[];

    @OneToMany(() => DeviationsEntity, (deviation) => deviation.product, { cascade: true })
    deviations: DeviationsEntity[];

    @OneToMany(() => BatchRecordsEntity, (batchRecord) => batchRecord.product, { cascade: true })
    batchRecords: BatchRecordsEntity[];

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

    @ManyToOne(() => ProductEntity)
    @JoinColumn({ name: 'previous_version_id' })
    previousVersion: ProductEntity;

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
    @CreateDateColumn({ type: 'timestamp', name: 'created_at' })
    createdAt: Date;

    @ApiProperty({ description: 'Timestamp when the record was last updated' })
    @UpdateDateColumn({ type: 'timestamp', name: 'updated_at' })
    updatedAt: Date;

    @ApiProperty({ description: 'Timestamp when the record was deleted (soft delete)' })
    @DeleteDateColumn({ type: 'timestamp', nullable: true, name: 'deleted_at' })
    deletedAt: Date | null;
}
