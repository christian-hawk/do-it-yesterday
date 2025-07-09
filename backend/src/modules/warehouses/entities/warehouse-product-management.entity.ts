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
import { WarehouseDetailsEntity } from './warehouse-details.entity';

@Entity('warehouse_product_management')
export class WarehouseProductManagementEntity {
    @PrimaryGeneratedColumn('uuid')
    @ApiProperty({ description: 'Unique identifier' })
    id: string;

    @ApiProperty({ description: 'Warehouse Detail ID reference' })
    @Column({ type: 'uuid', name: 'warehouse_detail_id' })
    warehouseDetailId: string;

    @ApiProperty({ description: 'Warehouse reference', type: () => WarehouseDetailsEntity })
    @ManyToOne(() => WarehouseDetailsEntity, (warehouse) => warehouse.productManagement)
    @JoinColumn({ name: 'warehouse_detail_id' })
    warehouse: WarehouseDetailsEntity;

    @ApiProperty({ example: 'ElectronicWMS', description: 'Primary status control method (ElectronicWMS or Placard)' })
    @Column({ type: 'varchar', length: 50, nullable: true })
    statusControlPrimary: string;

    @ApiProperty({ example: 'Robocom customized', description: 'Name of WMS system' })
    @Column({ type: 'varchar', length: 100, nullable: true })
    wmsSystemName: string;

    @ApiProperty({ example: 'W3-02', description: 'SOP/Reference for placard control' })
    @Column({ type: 'varchar', length: 100, nullable: true })
    placardControlRef: string;

    @ApiProperty({
        example: 'Item setup process description',
        description: 'Description of new product item set-up process',
    })
    @Column({ type: 'text', nullable: true })
    newProductSetupProcess: string;

    @ApiProperty({ example: true, description: 'Storage Ambient 15-30C' })
    @Column({ type: 'boolean', default: false })
    storageAmbient15_30C: boolean;

    @ApiProperty({ example: false, description: 'Storage Ambient 15-25C' })
    @Column({ type: 'boolean', default: false })
    storageAmbient15_25C: boolean;

    @ApiProperty({ example: true, description: 'Storage Cold Chain 2-8C' })
    @Column({ type: 'boolean', default: false })
    storageColdChain2_8C: boolean;

    @ApiProperty({ example: false, description: 'Storage Aerosol Cage' })
    @Column({ type: 'boolean', default: false })
    storageAerosolCage: boolean;

    @ApiProperty({ example: false, description: 'Storage Controlled Drug Cage' })
    @Column({ type: 'boolean', default: false })
    storageControlledDrugCage: boolean;

    @ApiProperty({ example: 'Special storage conditions', description: 'Description if Other storage is used' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    storageOtherDesc: string;

    @ApiProperty({ example: 'Case', description: 'Product tracking unit (Unit, Case, EA, ReferToWMS)' })
    @Column({ type: 'varchar', length: 50, nullable: true })
    productTrackingUnit: string;

    @ApiProperty({ example: true, description: 'System printouts provided on receipt?' })
    @Column({ type: 'boolean', default: false })
    wmsScreenshotOnReceipt: boolean;

    @ApiProperty({ example: true, description: 'System printouts provided on disposition?' })
    @Column({ type: 'boolean', default: false })
    wmsScreenshotOnDisposition: boolean;

    @ApiProperty({ example: true, description: 'Has quarantine area' })
    @Column({ type: 'boolean', default: true })
    hasQuarantineArea: boolean;

    @ApiProperty({ example: true, description: 'Has cold storage' })
    @Column({ type: 'boolean', default: false })
    hasColdStorage: boolean;

    @ApiProperty({ example: true, description: 'Has humidity control' })
    @Column({ type: 'boolean', default: false })
    hasHumidityControl: boolean;

    @ApiProperty({ example: true, description: 'Inventory on ZenQMS' })
    @Column({ type: 'boolean', default: true })
    inventoryOnZenQms: boolean;

    @ApiProperty({ example: 'Additional security measures in place', description: 'Notes' })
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
