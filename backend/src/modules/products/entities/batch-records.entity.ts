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
import { UserEntity } from '@qc/modules/users/entities';

@Entity('batch_records')
export class BatchRecordsEntity {
    @ApiProperty({ description: 'Unique ID for the batch record' })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({ description: 'Product ID' })
    @Column({ type: 'uuid', name: 'product_id' })
    productId: string;

    @ApiProperty({ description: 'Product reference', type: () => ProductEntity })
    @ManyToOne(() => ProductEntity)
    @JoinColumn({ name: 'product_id' })
    product: ProductEntity;

    @ApiProperty({ example: 'LOT123456', description: 'Batch/Lot number' })
    @Column({ type: 'varchar', length: 100, name: 'batch_number' })
    batchNumber: string;

    @ApiProperty({ example: '2023-11-15', description: 'Date of manufacture' })
    @Column({ type: 'date', nullable: true, name: 'manufacture_date' })
    manufactureDate: Date;

    @ApiProperty({ example: '2026-11-14', description: 'Expiry date' })
    @Column({ type: 'date', nullable: true, name: 'expiry_date' })
    expiryDate: Date;

    @ApiProperty({ example: '800 kg', description: 'Batch quantity with units' })
    @Column({ type: 'varchar', length: 100, nullable: true, name: 'quantity' })
    quantity: string;

    @ApiProperty({ example: 'Released', description: 'Current status of the batch' })
    @Column({ type: 'varchar', length: 50, nullable: true, name: 'status' })
    status: string;

    @ApiProperty({ example: '2023-12-01', description: 'Date when batch was released' })
    @Column({ type: 'date', nullable: true, name: 'released_date' })
    releasedDate: Date;

    @ApiProperty({ example: 'Released with special conditions', description: 'Any specific notes about release' })
    @Column({ type: 'text', nullable: true, name: 'release_notes' })
    releaseNotes: string;

    @ApiProperty({ description: 'QC Officer ID' })
    @Column({ type: 'uuid', nullable: true, name: 'qc_officer_id' })
    qcOfficerId: string;

    @ApiProperty({ description: 'QC Officer reference', type: () => UserEntity })
    @ManyToOne(() => UserEntity)
    @JoinColumn({ name: 'qc_officer_id' })
    qcOfficer: UserEntity;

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