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

@Entity('returns_process_configs')
export class ReturnsProcessConfigEntity {
    @PrimaryGeneratedColumn('uuid')
    @ApiProperty({ description: 'Unique identifier' })
    id: string;

    @ApiProperty({ description: 'Client Information Record ID reference' })
    @Column({ type: 'uuid', name: 'client_information_record_id' })
    clientInformationRecordId: string;

    @ManyToOne(() => ClientInformationRecordEntity, (record) => record.returnsProcessConfigs)
    @JoinColumn({ name: 'client_information_record_id' })
    clientInformationRecord: ClientInformationRecordEntity;

    @ApiProperty({ description: 'Warehouse Detail ID' })
    @Column({ type: 'uuid', nullable: true, name: 'warehouse_detail_id' })
    warehouseDetailId: string;

    @ApiProperty({ example: true, description: 'Is there a no-return policy for sterile products?' })
    @Column({ type: 'boolean', default: false })
    noReturnPolicyForSterile: boolean;

    @ApiProperty({ example: true, description: 'Is return to stock allowed after Q&C assessment?' })
    @Column({ type: 'boolean', default: false })
    allowReturnToStock: boolean;

    @ApiProperty({ example: 'QR-022', description: 'Reference to returns form' })
    @Column({ type: 'varchar', length: 100, nullable: true })
    returnsFormUsedRef: string;

    @ApiProperty({ example: 'Temp excursions and damage assessment notes', description: 'Notes on returns process' })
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
