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
    OneToMany,
} from 'typeorm';
import { ComplaintsProcessConfigSopEntity } from '../../client-information-records/entities/complaints-process-config-sop.entity';
import { PvProcessConfigSopEntity } from '../../client-information-records/entities/pv-process-config-sop.entity';
import { WarehouseDetailsEntity } from '@qc/modules/warehouses/entities';
import { RecallProcessConfigSopEntity } from '../../client-information-records/entities/recall-process-config-sop.entity';

@Entity('sops')
export class SopEntity {
    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'Unique identifier' })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({ example: 'ZEN-5432', description: 'Unique identifier from ZenQMS' })
    @Column({ type: 'varchar', length: 100, nullable: true, name: 'zenqms_id' })
    zenqmsId: string;

    @ApiProperty({ example: 'ACME-QA-SOP-042', description: 'SOP Number' })
    @Column({ type: 'varchar', length: 100 })
    sopNumber: string;

    @ApiProperty({ example: 'Product Complaint', description: 'Title of the SOP' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    sopTitle: string;

    @ApiProperty({ example: 'Managed by MAH / 4.0', description: 'Revision of the SOP' })
    @Column({ type: 'varchar', length: 50, nullable: true })
    sopRevision: string;

    @ApiProperty({ description: 'Date of current revision' })
    @Column({ type: 'date', nullable: true })
    revisionDate: Date;

    @ApiProperty({ description: 'Date when next review is required' })
    @Column({ type: 'date', nullable: true })
    nextReviewDate: Date;

    @ApiProperty({ example: 'https://qnc.zenqms.com/docs/ACME-QA-SOP-042', description: 'URL to document in ZenQMS' })
    @Column({ type: 'varchar', length: 500, nullable: true })
    documentUrl: string;

    @ApiProperty({ example: 'MAH / 3PL QA', description: 'Who manages this SOP' })
    @Column({ type: 'varchar', length: 100, nullable: true })
    managedBy: string;

    @ApiProperty({ example: 'ClientComplaint, PV, 3PL_Receiving', description: 'Area/Process SOP applies to' })
    @Column({ type: 'varchar', length: 100, nullable: true })
    context: string;

    @ApiProperty({ example: false, description: 'Whether this SOP is a Q&C SOP' })
    @Column({ type: 'boolean', default: false, name: 'qnc_sop' })
    qncSop: boolean;

    @ApiProperty({ description: 'When this record was last synced from ZenQMS' })
    @Column({ type: 'timestamp', nullable: true, name: 'last_synced_at' })
    lastSyncedAt: Date;

    @ApiProperty({ example: 'Success', description: 'Status of synchronization (Success, Pending, Error)' })
    @Column({ type: 'varchar', length: 50, nullable: true, name: 'sync_status' })
    syncStatus: string;

    @ApiProperty({ description: 'Foreign key to Warehouse Details' })
    @Column({ type: 'uuid', nullable: true, name: 'warehouse_detail_id' })
    warehouseDetailId: string;

    @ManyToOne('WarehouseDetailsEntity')
    @JoinColumn({ name: 'warehouse_detail_id' })
    warehouseDetail: WarehouseDetailsEntity;

    @ApiProperty({ description: 'Timestamp when the record was created' })
    @CreateDateColumn({ type: 'timestamp' })
    createdAt: Date;

    @ApiProperty({ description: 'Timestamp when the record was last updated' })
    @UpdateDateColumn({ type: 'timestamp' })
    updatedAt: Date;

    @ApiProperty({ description: 'Timestamp when the record was deleted (soft delete)' })
    @DeleteDateColumn({ type: 'timestamp', nullable: true })
    deletedAt: Date | null;

    @OneToMany(() => ComplaintsProcessConfigSopEntity, (configSop) => configSop.sop)
    complaintsProcessConfigSops: ComplaintsProcessConfigSopEntity[];

    @OneToMany(() => PvProcessConfigSopEntity, (configSop) => configSop.sop)
    pvProcessConfigSops: PvProcessConfigSopEntity[];

    @OneToMany(() => RecallProcessConfigSopEntity, (configSop) => configSop.sop)
    recallProcessConfigSops: RecallProcessConfigSopEntity[];
}
