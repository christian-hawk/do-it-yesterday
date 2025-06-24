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
import { ClientInformationRecordEntity } from './client-information-record.entity';

@Entity('shipping_process_configs')
export class ShippingProcessConfigEntity {
    @PrimaryGeneratedColumn('uuid')
    @ApiProperty({ description: 'Unique identifier' })
    id: string;

    @ApiProperty({ description: 'Client Information Record ID reference' })
    @Column({ type: 'uuid' })
    clientInformationRecordId: string;

    @ManyToOne(() => ClientInformationRecordEntity, (record) => record.shippingProcessConfigs)
    @JoinColumn({ name: 'clientInformationRecordId' })
    clientInformationRecord: ClientInformationRecordEntity;

    @ApiProperty({ example: 'INBOUND', description: 'Shipping direction (INBOUND or OUTBOUND)' })
    @Column({ type: 'varchar', length: 10 })
    shippingDirection: string;

    @ApiProperty({ example: 'Lynden Logistics', description: 'Shipping couriers used' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    shippingCouriers: string;

    @ApiProperty({ description: 'Client Logistics Contact ID' })
    @Column({ type: 'uuid', nullable: true })
    clientLogisticsContactId: string;

    @ApiProperty({ example: 'derry.ofarrell@jazzpharma.com', description: 'Shipment notification email' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    shipmentNotificationEmail: string;

    @ApiProperty({
        example: 'Standard advance notification required',
        description: 'Advance notification requirements',
    })
    @Column({ type: 'varchar', length: 255, nullable: true })
    advanceNotificationReq: string;

    @ApiProperty({ example: 'Monday-Friday business hours', description: 'Delivery schedule restrictions' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    deliveryScheduleRestrictions: string;

    @ApiProperty({
        example: 'Follow cold chain requirements for temperature-sensitive products',
        description: 'Special handling instructions',
    })
    @Column({ type: 'text', nullable: true })
    specialHandlingInstructions: string;

    @ApiProperty({ example: 'Jazz logistics managed through Lynden', description: 'Notes' })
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
