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
import { SpecificationsEntity } from './specifications.entity';

@Entity('packaging_components')
export class PackagingComponentsEntity {
    @ApiProperty({ description: 'Unique ID for the packaging component entry' })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({ description: 'Foreign key to Products' })
    @Column({ type: 'uuid', name: 'product_id' })
    productId: string;

    @ApiProperty({ description: 'Product reference', type: () => ProductEntity })
    @ManyToOne(() => ProductEntity)
    @JoinColumn({ name: 'product_id' })
    product: ProductEntity;

    @ApiProperty({ example: 'Primary Label', description: 'Type of packaging component' })
    @Column({ type: 'varchar', length: 100, name: 'component_type' })
    componentType: string;

    @ApiProperty({ example: 'EMCA004501', description: 'Internal number or code for the component' })
    @Column({ type: 'varchar', length: 100, name: 'component_number_code' })
    componentNumberCode: string;

    @ApiProperty({ example: '0306', description: 'Revision of the component spec/artwork' })
    @Column({ type: 'varchar', length: 50, nullable: true, name: 'revision' })
    revision: string;

    @ApiProperty({ example: '2024-06-07', description: 'Date of revision' })
    @Column({ type: 'date', nullable: true, name: 'revision_date' })
    revisionDate: Date;

    @ApiProperty({ example: '2024-06-07', description: 'Date of QA approval/review' })
    @Column({ type: 'date', nullable: true, name: 'qa_review_date' })
    qaReviewDate: Date;

    @ApiProperty({ example: 'New UPC', description: 'Brief description' })
    @Column({ type: 'varchar', length: 255, nullable: true, name: 'description' })
    description: string;

    @ApiProperty({ example: '735005284376', description: 'UPC or GTIN if applicable to this component' })
    @Column({ type: 'varchar', length: 50, nullable: true, name: 'upc_gtin' })
    upcGtin: string;

    @ApiProperty({ description: 'Specification ID' })
    @Column({ type: 'uuid', nullable: true, name: 'specification_id' })
    specificationId: string;

    @ApiProperty({ description: 'Specification reference', type: () => SpecificationsEntity })
    @ManyToOne(() => SpecificationsEntity)
    @JoinColumn({ name: 'specification_id' })
    specification: SpecificationsEntity;

    @ApiProperty({ example: true, description: 'Is this the current version of this component' })
    @Column({ type: 'boolean', default: true, name: 'is_current_version' })
    isCurrentVersion: boolean;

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
