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

@Entity('product_sample_requirements')
export class ProductSampleRequirementsEntity {
    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'Unique identifier' })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'Product ID' })
    @Column({ type: 'uuid', name: 'product_id' })
    productId: string;

    @ManyToOne(() => ProductEntity, (product) => product.sampleRequirements)
    @JoinColumn({ name: 'product_id' })
    product: ProductEntity;

    @ApiProperty({ example: '1 vial per carton', description: 'Package size in smallest unit' })
    @Column({ type: 'varchar', length: 255, name: 'package_size' })
    packageSize: string;

    @ApiProperty({ example: 'bottles, cases, vials per carton', description: 'Sold by (e.g. bottles, cases, vials per carton)', required: false })
    @Column({ type: 'varchar', length: 255, name: 'sold_by', nullable: true })
    soldBy?: string;

    @ApiProperty({ example: '1 unit', description: 'Quantity for full testing (units) or NA' })
    @Column({ type: 'varchar', length: 100, name: 'qty_for_full_testing' })
    qtyForFullTesting: string;

    @ApiProperty({ example: '1 unit', description: 'Quantity for ID testing (units) or NA' })
    @Column({ type: 'varchar', length: 100, name: 'qty_for_id_testing', nullable: true })
    qtyForIdTesting: string;

    @ApiProperty({ example: '1 unit', description: 'Quantity for packaging ID (units) or NA' })
    @Column({ type: 'varchar', length: 100, name: 'qty_for_packaging_id', nullable: true })
    qtyForPackagingId: string;

    @ApiProperty({ example: '1 unit', description: 'Quantity for lab testing (units) or NA' })
    @Column({ type: 'varchar', length: 100, name: 'qty_for_lab_testing', nullable: true })
    qtyForLabTesting: string;

    @ApiProperty({ example: 'ID testing notes', description: 'Notes for ID testing', required: false })
    @Column({ type: 'text', nullable: true, name: 'note_for_id_testing' })
    noteForIdTesting: string;

    @ApiProperty({ example: '1 unit', description: 'Quantity for Q&C (units) or NA' })
    @Column({ type: 'varchar', length: 100, name: 'qty_for_qc' })
    qtyForQc: string;

    @ApiProperty({ example: '1 unit', description: 'Quantity for retains full testing (units) or NA' })
    @Column({ type: 'varchar', length: 100, name: 'qty_for_retains_full' })
    qtyForRetainsFull: string;

    @ApiProperty({ example: '1 unit', description: 'Quantity for retains ID/PKG testing (units) or NA' })
    @Column({ type: 'varchar', length: 100, name: 'qty_for_retains_id', nullable: true })
    qtyForRetainsId: string;

    @ApiProperty({ example: '1 unit', description: 'Quantity for retains lab testing (units) or NA' })
    @Column({ type: 'varchar', length: 100, name: 'qty_for_retains_lab', nullable: true })
    qtyForRetainsLab: string;

    @ApiProperty({ example: '2 unit', description: 'Quantity for other samples (units) or NA' })
    @Column({ type: 'varchar', length: 100, name: 'qty_for_other_samples' })
    qtyForOtherSamples: string;

    @ApiProperty({ example: 'Testing notes', description: 'Notes for testing', required: false })
    @Column({ type: 'text', nullable: true, name: 'note_for_testing' })
    noteForTesting: string;

    @ApiProperty({ example: 'Q&C notes', description: 'Notes for Q&C', required: false })
    @Column({ type: 'text', nullable: true, name: 'note_for_qc' })
    noteForQc: string;

    @ApiProperty({ example: 'Retains notes', description: 'Notes for retains', required: false })
    @Column({ type: 'text', nullable: true, name: 'note_for_retains' })
    noteForRetains: string;

    @ApiProperty({ example: 'Other samples notes', description: 'Notes for other samples', required: false })
    @Column({ type: 'text', nullable: true, name: 'note_for_other_samples' })
    noteForOtherSamples: string;

    @ApiProperty({ example: 'Comments', description: 'Optional comments', required: false })
    @Column({ type: 'text', nullable: true, name: 'comments' })
    comments?: string;

    @ApiProperty({ example: 'Additional notes', description: 'Optional notes', required: false })
    @Column({ type: 'text', nullable: true, name: 'notes' })
    notes: string;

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
