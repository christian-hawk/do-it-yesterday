import { ApiProperty } from '@nestjs/swagger';
import {
    Column,
    CreateDateColumn,
    DeleteDateColumn,
    Entity,
    JoinColumn,
    ManyToOne,
    PrimaryColumn,
    UpdateDateColumn,
} from 'typeorm';
import { ShipmentEntity } from './shipment.entity';

@Entity('expiry_verifications')
export class ExpiryVerificationEntity {
    @ApiProperty()
    @PrimaryColumn({ type: 'uuid', name: 'shipment_id' })
    shipmentId: string;

    @ManyToOne(() => ShipmentEntity, (shipment) => shipment.expiryVerification, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'shipment_id' })
    shipment: ShipmentEntity;

    @Column({ type: 'date', nullable: true, name: 'date_of_manufacture' })
    dateOfManufacture: string | null;

    @Column({ type: 'int', nullable: true, name: 'shelf_life_value' })
    shelfLifeValue: number | null;

    @Column({ type: 'text', nullable: true, name: 'shelf_life_unit' })
    shelfLifeUnit: string | null;

    @Column({ type: 'date', nullable: true, name: 'calculated_expiry_date' })
    calculatedExpiryDate: string | null;

    @Column({ type: 'text', nullable: true, name: 'product_label_expiry_date' })
    productLabelExpiryDate: string | null;

    @CreateDateColumn({ type: 'timestamp', name: 'created_at' })
    createdAt: Date;
    @UpdateDateColumn({ type: 'timestamp', name: 'updated_at' })
    updatedAt: Date;
    @DeleteDateColumn({ type: 'timestamp', name: 'deleted_at', nullable: true })
    deletedAt?: Date | null;
}

