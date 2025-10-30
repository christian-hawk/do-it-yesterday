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

@Entity('deviations')
export class DeviationEntity {
    @ApiProperty()
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'uuid', name: 'shipment_id' })
    shipmentId: string;

    @ManyToOne(() => ShipmentEntity, (shipment) => shipment.deviations, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'shipment_id' })
    shipment: ShipmentEntity;

    @Column({ type: 'text', nullable: true })
    source: string | null;
    @Column({ type: 'text', nullable: true, name: 'deviation_number' })
    deviationNumber: string | null;
    @Column({ type: 'text', nullable: true })
    title: string | null;
    @Column({ type: 'text', nullable: true })
    description: string | null;
    @Column({ type: 'text', nullable: true })
    status: string | null;
    @Column({ type: 'date', nullable: true, name: 'opened_at' })
    openedAt: string | null;
    @Column({ type: 'date', nullable: true, name: 'closed_at' })
    closedAt: string | null;

    @CreateDateColumn({ type: 'timestamp', name: 'created_at' })
    createdAt: Date;
    @UpdateDateColumn({ type: 'timestamp', name: 'updated_at' })
    updatedAt: Date;
    @DeleteDateColumn({ type: 'timestamp', name: 'deleted_at', nullable: true })
    deletedAt?: Date | null;
}
