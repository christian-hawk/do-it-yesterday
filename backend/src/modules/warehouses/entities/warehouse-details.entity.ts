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


@Entity('warehouse_details')
export class WarehouseDetailsEntity {
    @PrimaryGeneratedColumn('uuid')
    @ApiProperty({ description: 'Unique identifier' })
    id: string;

    @ApiProperty({ description: 'Organization ID reference (3PL)' })
    @Column({ type: 'uuid', name: 'organization_id' })
    organizationId: string;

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
