import { ApiProperty } from '@nestjs/swagger';
import {
    Column,
    CreateDateColumn,
    Entity,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';

@Entity('shipment_steps')
export class ShipmentActivityStepEntity {
    @ApiProperty()
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'uuid', name: 'shipment_id' })
    shipmentId: string;

    @Column({ type: 'text' })
    name: string;

    @Column({ type: 'text' })
    status: string;

    @Column({ type: 'int', name: 'step_order' })
    stepOrder: number;

    @Column({ type: 'text', nullable: true, name: 'storage_uri' })
    storageUri: string | null;

    @Column({ type: 'uuid', nullable: true, name: 'executed_by' })
    executedBy: string | null;

    @Column({ type: 'timestamptz', nullable: true, name: 'completed_at' })
    completedAt: Date | null;

    @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
    createdAt: Date;

    @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
    updatedAt: Date;
}
