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
    @Column({ type: 'uuid', name: 'client_information_record_id' })
    clientInformationRecordId: string;

    @ManyToOne(() => ClientInformationRecordEntity, (record) => record.hcLotReleaseConfigs)
    @JoinColumn({ name: 'client_information_record_id' })
    clientInformationRecord: ClientInformationRecordEntity;

    @ApiProperty({ description: 'Product ID reference' })
    @Column({ type: 'uuid', name: 'product_id', nullable: true })
    productId: string;

    @ApiProperty({ example: 'Q&C', description: 'Who submits (Q&C, MAH, Client, Other)' })
    @Column({ type: 'varchar', length: 50, nullable: true })
    submittedBy: string;

    @ApiProperty({ example: 'cerb.lot_release@hc-sc.gc.ca', description: 'Email for HC submission' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    submissionEmailTo: string;

    @ApiProperty({ example: 'Group 2', description: 'Group classification for the HC lot release configuration' })
    @Column({ type: 'varchar', length: 255, name: 'group', nullable: true })
    group: string;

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
