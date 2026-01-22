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
import { ClientInformationRecordEntity } from './client-information-record.entity';
import { PvProcessConfigSopEntity } from './pv-process-config-sop.entity';

@Entity('pv_process_configs')
export class PvProcessConfigEntity {
    @PrimaryGeneratedColumn('uuid')
    @ApiProperty({ description: 'Unique identifier' })
    id: string;

    @ApiProperty({ description: 'Client Information Record ID reference' })
    @Column({ type: 'uuid', name: 'client_information_record_id' })
    clientInformationRecordId: string;

    @ManyToOne(() => ClientInformationRecordEntity, (record) => record.pvProcessConfigs)
    @JoinColumn({ name: 'client_information_record_id' })
    clientInformationRecord: ClientInformationRecordEntity;

    @ApiProperty({ description: 'AE Assessment Organization ID' })
    @Column({ type: 'uuid', nullable: true, name: 'ae_assessment_organization_id' })
    aeAssessmentOrganizationId: string;

    @ApiProperty({ example: 'ae.reports@example.com', description: 'Email for AE reporting' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    aeReportingEmail: string;

    @ApiProperty({ description: 'PMS Organization ID' })
    @Column({ type: 'uuid', nullable: true, name: 'pms_organization_id' })
    pmsOrganizationId: string;

    @ApiProperty({ example: 'pms@example.com', description: 'Email for PMS activities' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    pmsEmail: string;

    @ApiProperty({ description: 'Literature Search Organization ID' })
    @Column({ type: 'uuid', nullable: true, name: 'literature_search_organization_id' })
    literatureSearchOrganizationId: string;

    @ApiProperty({ description: 'Is Q&C conducting the GVP Self-Inspection?' })
    @Column({ type: 'boolean', default: false, name: 'qnc_conducting_gvp_self_inspection' })
    qncConductingGvpSelfInspection: boolean;

    @ApiProperty({ description: 'If Q&C is conducting self-inspection, what is the frequency?' })
    @Column({ type: 'varchar', length: 255, nullable: true, name: 'gvp_self_inspection_frequency' })
    gvpSelfInspectionFrequency: string;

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

    @OneToMany(() => PvProcessConfigSopEntity, (configSop) => configSop.pvProcessConfig)
    pvProcessConfigSops: PvProcessConfigSopEntity[];
}
