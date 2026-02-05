import { ApiProperty } from '@nestjs/swagger';
import {
    Column,
    CreateDateColumn,
    Entity,
    OneToMany,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
    DeleteDateColumn,
} from 'typeorm';
import { WarehouseProductManagementEntity } from './warehouse-product-management.entity';
import { SopEntity } from '@qc/modules/sops/entities/sop.entity';
import { ShippingProcessConfigEntity } from '@qc/modules/client-information-records/entities/shipping-process-config.entity';

@Entity('warehouse_details')
export class WarehouseDetailsEntity {
    @PrimaryGeneratedColumn('uuid')
    @ApiProperty({ description: 'Unique identifier' })
    id: string;

    @ApiProperty({ description: 'Client Information Record ID reference' })
    @Column({ type: 'uuid', name: 'client_information_record_id' })
    clientInformationRecordId: string;

    @ApiProperty({ description: 'Organization ID reference (3PL/warehouse operator)' })
    @Column({ type: 'uuid', name: 'organization_id', nullable: true })
    organizationId: string;

    @ApiProperty({ example: 'Main Distribution Center', description: 'Name of the warehouse facility' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    warehouseName: string;

    @ApiProperty({ example: 'OWN_WAREHOUSE', description: 'Type of storage arrangement' })
    @Column({ type: 'varchar', length: 50, nullable: true })
    storageType: string;

    @ApiProperty({
        example: '123 Industrial Ave, Toronto, ON M1B 2C3',
        description: 'Physical address of the warehouse',
    })
    @Column({ type: 'varchar', length: 500, nullable: true })
    warehouseAddress: string;

    @ApiProperty({ example: 'www.warehouse-solutions.com', description: 'Website URL of the warehouse facility' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    warehouseWebsite: string;

    @ApiProperty({
        example: '123e4567-e89b-12d3-a456-426614174003',
        description: 'Contact person ID for the warehouse',
    })
    @Column({ type: 'uuid', name: 'warehouse_contact_id', nullable: true })
    warehouseContactId: string;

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

    @ApiProperty({ example: true, description: 'Reviewed during Self Inspection?' })
    @Column({ type: 'boolean', default: false })
    sanitationSelfInspection: boolean;

    @ApiProperty({ example: false, description: 'Client downloads and sends reports?' })
    @Column({ type: 'boolean', default: false })
    sanitationClientDownloads: boolean;

    @ApiProperty({ example: 'Orkin', description: 'Vendor for pest control' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    pestControlVendor: string;

    @ApiProperty({ example: 'Monthly', description: 'Pest control self-inspection frequency' })
    @Column({ type: 'varchar', length: 50, nullable: true })
    pestControlSelfInspectionFreq: string;

    @ApiProperty({ example: true, description: 'Reviewed during Self Inspection?' })
    @Column({ type: 'boolean', default: false })
    pestControlSelfInspection: boolean;

    @ApiProperty({ example: false, description: 'Client downloads and sends reports?' })
    @Column({ type: 'boolean', default: false })
    pestControlClientDownloads: boolean;

    @ApiProperty({ example: true, description: 'Automated reports with alerts & alarms emailed?' })
    @Column({ type: 'boolean', default: false })
    pestControlAutomatedAlerts: boolean;

    @ApiProperty({ example: true, description: 'Whether the warehouse has temperature control' })
    @Column({ type: 'boolean', default: false })
    temperatureControlled: boolean;

    @ApiProperty({ example: '15-25°C', description: 'Temperature range maintained in the warehouse' })
    @Column({ type: 'varchar', length: 50, nullable: true })
    temperatureRange: string;

    @ApiProperty({ example: true, description: 'Whether the warehouse has GMP certification' })
    @Column({ type: 'boolean', default: false })
    gmpCertified: boolean;

    @ApiProperty({ example: 'GMP-2024-001', description: 'GMP certification number' })
    @Column({ type: 'varchar', length: 100, nullable: true })
    gmpCertificationNumber: string;

    @ApiProperty({ example: true, description: 'Whether the warehouse has GDP certification' })
    @Column({ type: 'boolean', default: false })
    gdpCertified: boolean;

    @ApiProperty({ example: 'GDP-2024-001', description: 'GDP certification number' })
    @Column({ type: 'varchar', length: 100, nullable: true })
    gdpCertificationNumber: string;

    @ApiProperty({
        example: 'Cold chain storage for temperature-sensitive products',
        description: 'Special handling requirements for products',
    })
    @Column({ type: 'text', nullable: true })
    specialHandlingRequirements: string;

    @ApiProperty({ example: 'Short-dated report details', description: 'Notes' })
    @Column({ type: 'text', nullable: true })
    notes: string;

    @ApiProperty({
        description: 'Warehouse product management details',
        type: () => [WarehouseProductManagementEntity],
    })
    @OneToMany(() => WarehouseProductManagementEntity, (wpm) => wpm.warehouse)
    productManagement: WarehouseProductManagementEntity[];

    @ApiProperty({
        description: 'SOPs associated with this warehouse',
        type: () => [SopEntity],
    })
    @OneToMany(() => SopEntity, (sop) => sop.warehouseDetail)
    sops: SopEntity[];

    @ApiProperty({
        description: 'Shipping process configurations for this warehouse',
        type: () => [ShippingProcessConfigEntity],
    })
    @OneToMany(() => ShippingProcessConfigEntity, (config) => config.warehouseDetail)
    shippingProcessConfigs: ShippingProcessConfigEntity[];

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
