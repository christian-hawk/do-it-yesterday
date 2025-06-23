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

@Entity('hc_lot_release_configs')
export class HcLotReleaseConfigEntity {
    @PrimaryGeneratedColumn('uuid')
    @ApiProperty({ description: 'Unique identifier' })
    id: string;

    @ApiProperty({ description: 'Client Information Record ID reference' })
    @Column({ type: 'uuid' })
    clientInformationRecordId: string;

    @ManyToOne(() => ClientInformationRecordEntity, (record) => record.hcLotReleaseConfigs)
    @JoinColumn({ name: 'clientInformationRecordId' })
    clientInformationRecord: ClientInformationRecordEntity;

    @ApiProperty({ description: 'Product ID reference' })
    @Column({ type: 'uuid' })
    productId: string;

    @ApiProperty({ example: 'Q&C', description: 'Who submits (Q&C, MAH, Client, Other)' })
    @Column({ type: 'varchar', length: 50, nullable: true })
    submittedBy: string;

    @ApiProperty({ example: 'cerb.lot_release@hc-sc.gc.ca', description: 'Email for HC submission' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    submissionEmailTo: string;

    @ApiProperty({ example: true, description: 'Can override lot release' })
    @Column({ type: 'boolean', default: false })
    canOverrideLotRelease: boolean;

    @ApiProperty({ example: true, description: 'Product can ship' })
    @Column({ type: 'boolean', default: true })
    productCanShip: boolean;

    @ApiProperty({ example: 90, description: 'Days lot not shippable' })
    @Column({ type: 'integer', nullable: true })
    daysLotNotShippable: number;

    @ApiProperty({ example: 'QC Review Required', description: 'Notes for disposition' })
    @Column({ type: 'text', nullable: true })
    notesForDisposition: string;

    @ApiProperty({ example: 'Additional HC submission notes', description: 'Notes on the process' })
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