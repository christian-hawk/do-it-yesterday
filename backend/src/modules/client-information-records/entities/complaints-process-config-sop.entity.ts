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
import { ComplaintsProcessConfigEntity } from './complaints-process-config.entity';
import { SopEntity } from '../../sops/entities/sop.entity';

@Entity('complaints_process_config_sops')
export class ComplaintsProcessConfigSopEntity {
    @PrimaryGeneratedColumn('uuid')
    @ApiProperty({ description: 'Unique identifier' })
    id: string;

    @ApiProperty({ description: 'Complaints Process Config ID' })
    @Column({ type: 'uuid', name: 'complaints_process_config_id' })
    complaintsProcessConfigId: string;

    @ManyToOne(() => ComplaintsProcessConfigEntity, (config) => config.complaintsProcessConfigSops)
    @JoinColumn({ name: 'complaints_process_config_id' })
    complaintsProcessConfig: ComplaintsProcessConfigEntity;

    @ApiProperty({ description: 'SOP ID' })
    @Column({ type: 'uuid', name: 'sop_id' })
    sopId: string;

    @ManyToOne(() => SopEntity, (sop) => sop.complaintsProcessConfigSops)
    @JoinColumn({ name: 'sop_id' })
    sop: SopEntity;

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
