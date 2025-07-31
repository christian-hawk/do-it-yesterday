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
import { PvProcessConfigEntity } from './pv-process-config.entity';
import { SopEntity } from '../../sops/entities/sop.entity';

@Entity('pv_process_config_sops')
export class PvProcessConfigSopEntity {
    @PrimaryGeneratedColumn('uuid')
    @ApiProperty({ description: 'Unique identifier' })
    id: string;

    @ApiProperty({ description: 'PV Process Config ID' })
    @Column({ type: 'uuid', name: 'pv_process_config_id' })
    pvProcessConfigId: string;

    @ManyToOne(() => PvProcessConfigEntity, (config) => config.pvProcessConfigSops)
    @JoinColumn({ name: 'pv_process_config_id' })
    pvProcessConfig: PvProcessConfigEntity;

    @ApiProperty({ description: 'SOP ID' })
    @Column({ type: 'uuid', name: 'sop_id' })
    sopId: string;

    @ManyToOne(() => SopEntity, (sop) => sop.pvProcessConfigSops)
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
