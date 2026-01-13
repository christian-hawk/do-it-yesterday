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
import { RecallProcessConfigEntity } from './recall-process-config.entity';
import { SopEntity } from '../../sops/entities/sop.entity';

@Entity('recall_process_config_sops')
export class RecallProcessConfigSopEntity {
    @PrimaryGeneratedColumn('uuid')
    @ApiProperty({ description: 'Unique identifier' })
    id: string;

    @ApiProperty({ description: 'Recall Process Config ID' })
    @Column({ type: 'uuid', name: 'recall_process_config_id' })
    recallProcessConfigId: string;

    @ManyToOne(() => RecallProcessConfigEntity, (config) => config.recallProcessConfigSops)
    @JoinColumn({ name: 'recall_process_config_id' })
    recallProcessConfig: RecallProcessConfigEntity;

    @ApiProperty({ description: 'SOP ID' })
    @Column({ type: 'uuid', name: 'sop_id' })
    sopId: string;

    @ManyToOne(() => SopEntity, (sop) => sop.recallProcessConfigSops)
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
