import { ApiProperty } from '@nestjs/swagger';
import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { ShipmentEntity } from './shipment.entity';
import { UserEntity } from '@qc/modules/users/entities/user.entity';

@Entity('shipment_assignees')
export class ShipmentAssigneeEntity {
    @ApiProperty()
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'uuid', name: 'shipment_id' })
    shipmentId: string;

    @ManyToOne(() => ShipmentEntity, (s) => s.id, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'shipment_id' })
    shipment: ShipmentEntity;

    @Column({ type: 'uuid', name: 'user_id' })
    userId: string;

    @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'user_id' })
    user: UserEntity;

    @Column({ type: 'text' })
    role: string; // e.g., 'Disposition Consultant' | 'Auditor'

    @CreateDateColumn({ type: 'timestamp', name: 'assigned_at' })
    assignedAt: Date;

    @CreateDateColumn({ type: 'timestamp', name: 'created_at' })
    createdAt: Date;
}


