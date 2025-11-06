import { ApiProperty } from '@nestjs/swagger';
import {
    Column,
    CreateDateColumn,
    DeleteDateColumn,
    Entity,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { ShipmentEntity } from './shipment.entity';

@Entity('lots')
export class LotEntity {
    @ApiProperty()
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty()
    @Column({ type: 'uuid', name: 'shipment_id' })
    shipmentId: string;

    @ManyToOne(() => ShipmentEntity, (shipment) => shipment.lots, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'shipment_id' })
    shipment: ShipmentEntity;

    @ApiProperty()
    @Column({ type: 'text', name: 'lot_number', unique: true })
    lotNumber: string;

    @CreateDateColumn({ type: 'timestamp', name: 'created_at' })
    createdAt: Date;

    @UpdateDateColumn({ type: 'timestamp', name: 'updated_at' })
    updatedAt: Date;

    @DeleteDateColumn({ type: 'timestamp', name: 'deleted_at', nullable: true })
    deletedAt?: Date | null;
}
