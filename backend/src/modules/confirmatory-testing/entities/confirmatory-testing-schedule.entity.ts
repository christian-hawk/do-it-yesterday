import { ApiProperty } from '@nestjs/swagger';
import {
    Column,
    CreateDateColumn,
    DeleteDateColumn,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    OneToMany,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { ProductEntity } from '@qc/modules/products/entities';
import { YearlyTestRecordEntity } from './yearly-test-record.entity';

@Entity('confirmatory_testing_schedules')
@Index('uq_confirmatory_testing_schedules_product_id', ['productId'], { unique: true })
export class ConfirmatoryTestingScheduleEntity {
    @ApiProperty({ description: 'Unique identifier for the confirmatory testing schedule' })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({ description: 'Foreign key reference to the associated product' })
    @Column({ type: 'uuid', name: 'product_id' })
    productId: string;

    @ManyToOne(() => ProductEntity)
    @JoinColumn({ name: 'product_id' })
    product: ProductEntity;

    @ApiProperty({ description: 'Client product number (cached for reporting)' })
    @Column({ type: 'varchar', length: 100, name: 'product_number' })
    productNumber: string;

    @ApiProperty({ description: 'Product brand and name (cached for reporting)' })
    @Column({ type: 'varchar', length: 500, name: 'product_brand_name' })
    productBrandName: string;

    @ApiProperty({ description: 'Drug Identification Number', required: false })
    @Column({ type: 'varchar', length: 50, nullable: true, name: 'din' })
    din?: string;

    @ApiProperty({ description: 'Natural Product Number', required: false })
    @Column({ type: 'varchar', length: 50, nullable: true, name: 'npn' })
    npn?: string;

    @ApiProperty({ description: 'Fabricator details', required: false })
    @Column({ type: 'varchar', length: 500, nullable: true, name: 'fabricator' })
    fabricator?: string;

    @ApiProperty({ description: 'Product size descriptor', required: false })
    @Column({ type: 'varchar', length: 100, nullable: true, name: 'size' })
    size?: string;

    @ApiProperty({ description: 'Dosage form descriptor', required: false })
    @Column({ type: 'varchar', length: 500, nullable: true, name: 'dosage_form' })
    dosageForm?: string;

    @ApiProperty({ description: 'Quantity required for full confirmatory test', required: false })
    @Column({ type: 'varchar', length: 100, nullable: true, name: 'qty_for_full_test' })
    qtyForFullTest?: string;

    @OneToMany(() => YearlyTestRecordEntity, (test) => test.schedule, {
        cascade: ['insert', 'update'],
    })
    yearlyTests: YearlyTestRecordEntity[];

    @ApiProperty({ description: 'Flag indicating whether the schedule is active' })
    @Column({ type: 'boolean', name: 'is_active', default: true })
    isActive: boolean;

    @ApiProperty({ description: 'Optional reason why the schedule is disabled', required: false })
    @Column({ type: 'varchar', length: 500, nullable: true, name: 'disabled_reason' })
    disabledReason?: string | null;

    @ApiProperty({ description: 'User display name of who created the schedule', required: false })
    @Column({ type: 'varchar', length: 150, nullable: true, name: 'created_by' })
    createdBy?: string;

    @ApiProperty({ description: 'User display name of who last updated the schedule', required: false })
    @Column({ type: 'varchar', length: 150, nullable: true, name: 'last_updated_by' })
    lastUpdatedBy?: string;

    @ApiProperty({ description: 'Timestamp when the record was created' })
    @CreateDateColumn({ type: 'timestamp with time zone', name: 'created_at' })
    createdAt: Date;

    @ApiProperty({ description: 'Timestamp when the record was last updated' })
    @UpdateDateColumn({ type: 'timestamp with time zone', name: 'updated_at' })
    updatedAt: Date;

    @ApiProperty({ description: 'Timestamp when the record was soft-deleted', required: false })
    @DeleteDateColumn({ type: 'timestamp with time zone', name: 'deleted_at' })
    deletedAt: Date | null;
}

