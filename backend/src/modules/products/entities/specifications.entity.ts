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

@Entity('specifications')
export class SpecificationsEntity {
    @ApiProperty({ description: 'Unique identifier for the specification' })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({ description: 'Foreign key to Products' })
    @Column({ type: 'uuid', name: 'product_id' })
    productId: string;

    @ApiProperty({ description: 'Product reference', type: () => ProductEntity })
    @ManyToOne(() => ProductEntity)
    @JoinColumn({ name: 'product_id' })
    product: ProductEntity;

    @ApiProperty({ example: 'MBR', description: 'Type of specification' })
    @Column({ type: 'varchar', length: 100, name: 'specification_type' })
    specificationType: string;

    @ApiProperty({ example: 'MPS MBR CO# 24008', description: 'Document/Spec Number' })
    @Column({ type: 'varchar', length: 255, name: 'document_number' })
    documentNumber: string;

    @ApiProperty({ example: 'Rev. 01', description: 'Revision number/identifier' })
    @Column({ type: 'varchar', length: 50, nullable: true, name: 'revision' })
    revision: string;

    @ApiProperty({ example: '2024-02-05', description: 'Date of this revision' })
    @Column({ type: 'date', nullable: true, name: 'revision_date' })
    revisionDate: Date;

    @ApiProperty({ example: '2024-02-05', description: 'Effective date of this revision' })
    @Column({ type: 'date', nullable: true, name: 'effective_date' })
    effectiveDate: Date;

    @ApiProperty({
        example: 'Master Batch Record for 800kg process',
        description: 'Brief description or title of the spec',
    })
    @Column({ type: 'text', nullable: true, name: 'description' })
    description: string;

    @ApiProperty({ example: '800 kg', description: 'Related specification quantity' })
    @Column({ type: 'varchar', length: 50, nullable: true, name: 'related_spec_qty' })
    relatedSpecQty: string;

    @ApiProperty({ example: true, description: 'Is this a Master Specification?' })
    @Column({ type: 'boolean', nullable: true, name: 'is_master' })
    isMaster: boolean;

    @ApiProperty({ example: '/docs/specs/MBR_24008_Rev01.pdf', description: 'Link or path to the actual document' })
    @Column({ type: 'varchar', length: 500, nullable: true, name: 'file_path_or_reference' })
    filePathOrReference: string;

    @ApiProperty({ example: true, description: 'Is this the current active version?' })
    @Column({ type: 'boolean', default: true, name: 'is_current_version' })
    isCurrentVersion: boolean;

    @ApiProperty({ description: 'Source organization ID' })
    @Column({ type: 'uuid', nullable: true, name: 'source_organization_id' })
    sourceOrganizationId: string;

    @ApiProperty({ description: 'Source organization reference', type: () => OrganizationEntity })
    @ManyToOne(() => OrganizationEntity)
    @JoinColumn({ name: 'source_organization_id' })
    sourceOrganization: OrganizationEntity;

    @ApiProperty({ example: false, description: 'Is regulatory review required for this spec?' })
    @Column({ type: 'boolean', default: false, name: 'regulatory_review_required' })
    regulatoryReviewRequired: boolean;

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
