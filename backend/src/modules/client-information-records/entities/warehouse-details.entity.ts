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
import { ClientInformationRecordEntity } from './client-information-record.entity';
import { StorageType } from '@qc/shared/enums';
import { WarehouseProductManagementEntity } from './warehouse-product-management.entity';

@Entity('warehouse_details')
export class WarehouseDetailsEntity {
    @PrimaryGeneratedColumn('uuid')
    @ApiProperty({ description: 'Unique identifier' })
    id: string;

    @ApiProperty({ description: 'Client Information Record ID reference' })
    @Column({ type: 'uuid' })
    clientInformationRecordId: string;

    @ManyToOne(() => ClientInformationRecordEntity, (record) => record.warehouseDetails)
    @JoinColumn({ name: 'clientInformationRecordId' })
    @ApiProperty({ description: 'Client record reference', type: () => ClientInformationRecordEntity })
    clientInformationRecord: ClientInformationRecordEntity;

    @ApiProperty({ example: 'Main Distribution Center', description: 'Warehouse name' })
    @Column({ type: 'varchar', length: 255 })
    warehouseName: string;

    @ApiProperty({ example: '456 Storage Ave', description: 'Warehouse address' })
    @Column({ type: 'varchar', length: 500, nullable: true })
    warehouseAddress: string;

    @ApiProperty({ example: StorageType.OWN_WAREHOUSE, description: 'Storage type', enum: StorageType })
    @Column({ type: 'enum', enum: StorageType, enumName: 'storage_type_enum' })
    storageType: StorageType;

    @ApiProperty({ example: true, description: 'Has security' })
    @Column({ type: 'boolean', default: true })
    hasSecurity: boolean;

    @ApiProperty({ example: true, description: 'Has CCTV' })
    @Column({ type: 'boolean', default: true })
    hasCctv: boolean;

    @ApiProperty({ example: true, description: 'Is warehouse on Client/Importer DEL annex?' })
    @Column({ type: 'boolean', default: false })
    clientImporterDelAnnex: boolean;

    @ApiProperty({ example: true, description: 'Does 3PL have its own QMS?' })
    @Column({ type: 'boolean', default: false })
    hasOwnQms: boolean;

    @ApiProperty({ example: false, description: 'Does 3PL use Q&C QMS?' })
    @Column({ type: 'boolean', default: false })
    usesQncQms: boolean;

    @ApiProperty({ example: 'TempTracker Inc', description: 'Vendor for temperature monitoring' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    tempMonitoringVendor: string;

    @ApiProperty({ example: 'Monthly', description: 'Temperature monitoring report frequency' })
    @Column({ type: 'varchar', length: 50, nullable: true })
    tempMonitoringReportFrequency: string;

    @ApiProperty({ example: true, description: 'Automated reports with alerts & alarms emailed?' })
    @Column({ type: 'boolean', default: false })
    tempMonitoringAutomatedAlerts: boolean;

    @ApiProperty({ example: false, description: 'Client downloads and sends reports?' })
    @Column({ type: 'boolean', default: false })
    tempMonitoringClientDownloads: boolean;

    @ApiProperty({ example: true, description: 'Reviewed during Self Inspection?' })
    @Column({ type: 'boolean', default: false })
    tempMonitoringSelfInspection: boolean;

    @ApiProperty({ example: 'Warehouse staff', description: 'Who performs sanitation' })
    @Column({ type: 'varchar', length: 100, nullable: true })
    sanitationPerformedBy: string;

    @ApiProperty({ example: 'Quarterly', description: 'Sanitation self-inspection frequency' })
    @Column({ type: 'varchar', length: 50, nullable: true })
    sanitationSelfInspectionFreq: string;

    @ApiProperty({ example: 'Orkin', description: 'Vendor for pest control' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    pestControlVendor: string;

    @ApiProperty({ example: 'Monthly', description: 'Pest control self-inspection frequency' })
    @Column({ type: 'varchar', length: 50, nullable: true })
    pestControlSelfInspectionFreq: string;

    @ApiProperty({ example: 'Short-dated report details', description: 'Notes' })
    @Column({ type: 'text', nullable: true })
    notes: string;

    @ApiProperty({
        description: 'Warehouse product management details',
        type: () => [WarehouseProductManagementEntity],
    })
    @OneToMany(() => WarehouseProductManagementEntity, (wpm) => wpm.warehouse)
    productManagement: WarehouseProductManagementEntity[];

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
