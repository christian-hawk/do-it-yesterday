import { ApiProperty } from '@nestjs/swagger';
import { Column, CreateDateColumn, Entity, ManyToOne, JoinColumn, PrimaryGeneratedColumn, UpdateDateColumn, DeleteDateColumn } from 'typeorm';

@Entity('shipping_process_configs')
export class ShippingProcessConfigEntity {
    @PrimaryGeneratedColumn('uuid')
    @ApiProperty({ description: 'Unique identifier' })
    id: string;

    @ApiProperty({ description: 'Warehouse Detail ID reference' })
    @Column({ type: 'uuid', name: 'warehouse_detail_id', nullable: true })
    warehouseDetailId: string;

    @ManyToOne('WarehouseDetailsEntity', 'shippingProcessConfigs')
    @JoinColumn({ name: 'warehouse_detail_id' })
    warehouseDetail: any;

    @ApiProperty({ description: 'Product ID reference' })
    @Column({ type: 'uuid', name: 'product_id', nullable: true })
    productId: string;

    @ApiProperty({ example: 'Inbound', description: 'Shipping direction (Inbound or Outbound)' })
    @Column({ type: 'varchar', length: 10 })
    direction: string;

    @ApiProperty({ example: true, description: 'Is controlled temperature shipping used?' })
    @Column({ type: 'boolean', default: false })
    controlledTempShippingUsed: boolean;

    @ApiProperty({ example: 'Topa Thermal, CSafe RKN, Credo Cubes', description: 'Type of container/vehicle' })
    @Column({ type: 'text', nullable: true })
    containerOrVehicleType: string;

    @ApiProperty({ example: true, description: 'Are temperature data loggers used?' })
    @Column({ type: 'boolean', default: false })
    tempDataLoggersUsed: boolean;

    @ApiProperty({ example: 'LIBERO CB, Sensitech', description: 'Type of logger' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    loggerType: string;

    @ApiProperty({ example: 'Internal', description: 'Logger location (Internal, External for inbound)' })
    @Column({ type: 'varchar', length: 50, nullable: true })
    loggerLocation: string;

    @ApiProperty({ example: true, description: 'Is heated service required?' })
    @Column({ type: 'boolean', default: false })
    heatedServiceRequired: boolean;

    @ApiProperty({ example: 'November-March', description: 'Date range for heated service' })
    @Column({ type: 'varchar', length: 100, nullable: true })
    heatedServiceDateRange: string;

    @ApiProperty({ example: true, description: 'Protect from freezing required (for Outbound)' })
    @Column({ type: 'boolean', default: false })
    protectFromFreezingRequired: boolean;

    @ApiProperty({
        example: 'DHL Global Forwarding, FedEx Custom Critical, ATS',
        description: 'Transportation provider name',
    })
    @Column({ type: 'varchar', length: 255, nullable: true })
    transportationProviderName: string;

    @ApiProperty({ description: 'Client logistics contact ID' })
    @Column({ type: 'uuid', nullable: true, name: 'logistics_contact_id' })
    logisticsContactId: string;

    @ApiProperty({ example: 'Alternate providers, US-labelled product details', description: 'Notes' })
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
