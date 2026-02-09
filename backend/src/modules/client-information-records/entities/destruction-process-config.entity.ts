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

@Entity('destruction_process_configs')
export class DestructionProcessConfigEntity {
    @PrimaryGeneratedColumn('uuid')
    @ApiProperty({ description: 'Unique identifier' })
    id: string;

    @ApiProperty({ description: 'Client Information Record ID reference' })
    @Column({ type: 'uuid', name: 'client_information_record_id' })
    clientInformationRecordId: string;

    @ManyToOne(() => ClientInformationRecordEntity, (record) => record.destructionProcessConfigs)
    @JoinColumn({ name: 'client_information_record_id' })
    clientInformationRecord: ClientInformationRecordEntity;

    @ApiProperty({ description: 'Warehouse Detail ID' })
    @Column({ type: 'uuid', nullable: true, name: 'warehouse_detail_id' })
    warehouseDetailId: string;

    @ApiProperty({ example: true, description: 'Is destruction approved by Q&C only?' })
    @Column({ type: 'boolean', default: false })
    approvedByQncOnly: boolean;

    @ApiProperty({ description: 'Comments for Q&C only approval' })
    @Column({ type: 'text', nullable: true, name: 'approved_by_qnc_only_comments' })
    approvedByQncOnlyComments: string;

    @ApiProperty({ example: false, description: 'Is destruction approved by both Q&C and Client?' })
    @Column({ type: 'boolean', default: false })
    approvedByQncAndClient: boolean;

    @ApiProperty({ description: 'Comments for Q&C and Client approval' })
    @Column({ type: 'text', nullable: true, name: 'approved_by_qnc_and_client_comments' })
    approvedByQncAndClientComments: string;

    @ApiProperty({ example: 'W-017', description: 'Reference to warehouse damage report' })
    @Column({ type: 'varchar', length: 100, nullable: true })
    warehouseDamageReportRef: string;

    @ApiProperty({
        example: 'Product on Hold by Location report details',
        description: 'Details about Product on Hold report',
    })
    @Column({ type: 'text', nullable: true })
    productOnHoldReportDetails: string;

    @ApiProperty({
        example: 'Monthly Short-Dated report process',
        description: 'Details about monthly Short-Dated report',
    })
    @Column({ type: 'text', nullable: true })
    shortDatedReportDetails: string;

    @ApiProperty({ example: true, description: 'Is Certificate of Destruction obtained?' })
    @Column({ type: 'boolean', default: false })
    certificateOfDestructionReq: boolean;

    @ApiProperty({
        example: 'Authorizing QA items and destruction procedures',
        description: 'Notes on destruction process',
    })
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
