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
import { ProductEntity } from './product.entity';
import { OrganizationEntity } from '@qc/modules/organizations/entities';

@Entity('product_testing_requirements')
export class ProductTestingRequirementsEntity {
    @ApiProperty({ description: 'Unique ID for the testing requirement' })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({ description: 'Foreign key to Products' })
    @Column({ type: 'uuid', name: 'product_id' })
    productId: string;

    @ApiProperty({ description: 'Product reference', type: () => ProductEntity })
    @ManyToOne(() => ProductEntity)
    @JoinColumn({ name: 'product_id' })
    product: ProductEntity;

    @ApiProperty({ example: 'WSM#4', description: 'Test method identifier/name' })
    @Column({ type: 'varchar', length: 256, name: 'test_method' })
    testMethod: string;

    @ApiProperty({ example: 'Appearance', description: 'Test method description', required: false })
    @Column({ type: 'text', nullable: true, name: 'test_description' })
    testDescription?: string;

    @ApiProperty({
        example: 'As per finished product specification',
        description: 'Test specifications',
        required: false,
    })
    @Column({ type: 'text', nullable: true, name: 'test_specifications' })
    testSpecifications?: string;

    @ApiProperty({ example: 'Rev 2', description: 'Test method revision', required: false })
    @Column({ type: 'text', nullable: true, name: 'test_revision' })
    testRevision?: string;

    @ApiProperty({ example: false, description: 'Is identity testing?' })
    @Column({ type: 'boolean', default: false, name: 'is_identity' })
    isIdentity: boolean;

    @ApiProperty({ example: false, description: 'Is confirmatory testing?' })
    @Column({ type: 'boolean', default: false, name: 'is_confirmatory' })
    isConfirmatory: boolean;

    @ApiProperty({ example: false, description: 'Is release testing?' })
    @Column({ type: 'boolean', default: false, name: 'is_release' })
    isRelease: boolean;

    @ApiProperty({ example: false, description: 'Is full testing?' })
    @Column({ type: 'boolean', default: false, name: 'is_full' })
    isFull: boolean;

    @ApiProperty({ example: 'Validated', description: 'Test method validation status', required: false })
    @Column({ type: 'text', nullable: true, name: 'test_validation' })
    testValidation?: string;

    @ApiProperty({ example: '2024-01-15', description: 'Test validation approval date', required: false })
    @Column({ type: 'date', nullable: true, name: 'test_validation_approval_date' })
    testValidationApprovalDate?: Date;

    @ApiProperty({ example: true, description: 'Is this test generally required?' })
    @Column({ type: 'boolean', default: true, name: 'is_required' })
    isRequired: boolean;

    @ApiProperty({ example: 'Annually for first lot', description: 'Test frequency' })
    @Column({ type: 'varchar', length: 100, nullable: true, name: 'frequency' })
    frequency: string;

    @ApiProperty({ description: 'Testing organization ID' })
    @Column({ type: 'uuid', nullable: true, name: 'testing_organization_id' })
    testingOrganizationId: string;

    @ApiProperty({ description: 'Testing organization reference', type: () => OrganizationEntity })
    @ManyToOne(() => OrganizationEntity)
    @JoinColumn({ name: 'testing_organization_id' })
    testingOrganization: OrganizationEntity;

    @ApiProperty({ example: false, description: 'Is UI Certification required?' })
    @Column({ type: 'boolean', default: false, name: 'uic_required' })
    uicRequired: boolean;

    @ApiProperty({ example: 'Not required for NPNs', description: 'Reason for UIC exemption' })
    @Column({ type: 'varchar', length: 255, nullable: true, name: 'uic_exempt_reason' })
    uicExemptReason: string;

    @ApiProperty({ example: '2024-06-07', description: 'Expiry date of UI Certificate' })
    @Column({ type: 'date', nullable: true, name: 'ui_cert_expiry_date' })
    uiCertExpiryDate: Date;

    @ApiProperty({ example: '2023-11-15', description: 'Date of Certificate of Validation' })
    @Column({ type: 'date', nullable: true, name: 'certificate_validation_date' })
    certificateValidationDate: Date;

    @ApiProperty({ example: 'Temporarily exempted from confirmatory', description: 'Notes on exemptions' })
    @Column({ type: 'text', nullable: true, name: 'exemption_notes' })
    exemptionNotes: string;

    @ApiProperty({
        example: 'Send lots for Heavy metal to CAL',
        description: 'Additional comments specific to testing',
    })
    @Column({ type: 'text', nullable: true, name: 'comments' })
    comments: string;

    @ApiProperty({ example: 'Complete', description: 'Status of the testing requirement (Pending or Complete)', required: false })
    @Column({ type: 'varchar', length: 20, default: 'Complete', name: 'status' })
    status: string;

    @ApiProperty({ example: 0.95, description: 'ML extraction confidence score (0.0 to 1.0)', required: false })
    @Column({ type: 'decimal', precision: 5, scale: 4, nullable: true, name: 'extraction_confidence' })
    extractionConfidence: number | null;

    @ApiProperty({
        example: 'Minor formatting variation in test method name',
        description: 'Notes about extraction quality or ambiguity',
        required: false,
    })
    @Column({ type: 'text', nullable: true, name: 'extraction_notes' })
    extractionNotes: string | null;

    @ApiProperty({
        example: '2024-01-18T10:30:00Z',
        description: 'Timestamp of last successful specification extraction',
        required: false,
    })
    @Column({ type: 'timestamp', nullable: true, name: 'last_extracted_at' })
    lastExtractedAt: Date | null;

    @ApiProperty({
        example: '550e8400-e29b-41d4-a716-446655440000',
        description: 'Reference to the finished product specification document used for extraction',
        required: false,
    })
    @Column({ type: 'uuid', nullable: true, name: 'extracted_from_document_id' })
    extractedFromDocumentId: string | null;

    @ApiProperty({
        example: '550e8400-e29b-41d4-a716-446655440000',
        description: 'Reference to the Complete requirement that this pending row would replace/update',
        required: false,
    })
    @Column({ type: 'uuid', nullable: true, name: 'matched_complete_requirement_id' })
    matchedCompleteRequirementId: string | null;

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
