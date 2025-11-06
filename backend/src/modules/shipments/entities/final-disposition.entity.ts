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

@Entity('final_dispositions')
export class FinalDispositionEntity {
    @ApiProperty()
    @PrimaryColumn({ type: 'uuid', name: 'shipment_id' })
    shipmentId: string;

    @ManyToOne(() => ShipmentEntity, (shipment) => shipment.finalDisposition, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'shipment_id' })
    shipment: ShipmentEntity;

    @Column({ type: 'varchar', nullable: true })
    status: string | null;

    @Column({ type: 'int', nullable: true, name: 'qty_value' })
    qtyValue: number | null;
    @Column({ type: 'text', nullable: true, name: 'qty_unit' })
    qtyUnit: string | null;

    @Column({ type: 'text', nullable: true, name: 'internal_deviation_number' })
    internalDeviationNumber: string | null;
    @Column({ type: 'text', nullable: true, name: 'testing_lab_deviation_number' })
    testingLabDeviationNumber: string | null;

    @Column({ type: 'text', nullable: true, name: 'comments_raw' })
    commentsRaw: string | null;
    @Column({ type: 'int', nullable: true, name: 'total_units_received' })
    totalUnitsReceived: number | null;
    @Column({ type: 'int', nullable: true, name: 'units_for_inspection' })
    unitsForInspection: number | null;
    @Column({ type: 'int', nullable: true, name: 'units_for_retains' })
    unitsForRetains: number | null;

    @CreateDateColumn({ type: 'timestamp', name: 'created_at' })
    createdAt: Date;
    @UpdateDateColumn({ type: 'timestamp', name: 'updated_at' })
    updatedAt: Date;
    @DeleteDateColumn({ type: 'timestamp', name: 'deleted_at', nullable: true })
    deletedAt?: Date | null;
}
