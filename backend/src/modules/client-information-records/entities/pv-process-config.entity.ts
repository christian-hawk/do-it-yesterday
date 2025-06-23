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

@Entity('pv_process_configs')
export class PvProcessConfigEntity {
    @PrimaryGeneratedColumn('uuid')
    @ApiProperty({ description: 'Unique identifier' })
    id: string;

    @ApiProperty({ description: 'Client Information Record ID reference' })
    @Column({ type: 'uuid' })
    clientInformationRecordId: string;

    @ManyToOne(() => ClientInformationRecordEntity, (record) => record.pvProcessConfigs)
    @JoinColumn({ name: 'clientInformationRecordId' })
    clientInformationRecord: ClientInformationRecordEntity;

    @ApiProperty({ description: 'AE Assessment Organization ID' })
    @Column({ type: 'uuid', nullable: true })
    aeAssessmentOrganizationId: string;

    @ApiProperty({ example: 'ae.reports@example.com', description: 'Email for AE reporting' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    aeReportingEmail: string;

    @ApiProperty({ description: 'PMS Organization ID' })
    @Column({ type: 'uuid', nullable: true })
    pmsOrganizationId: string;

    @ApiProperty({ example: 'pms@example.com', description: 'Email for PMS activities' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    pmsEmail: string;

    @ApiProperty({ description: 'Literature Search Organization ID' })
    @Column({ type: 'uuid', nullable: true })
    literatureSearchOrganizationId: string;

    @ApiProperty({ example: 'Q&C not involved for AE assessment', description: 'Notes on PV process' })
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