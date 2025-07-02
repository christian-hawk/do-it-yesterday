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

@Entity('temp_excursion_post_release_configs')
export class TempExcursionPostReleaseConfigEntity {
    @PrimaryGeneratedColumn('uuid')
    @ApiProperty({ description: 'Unique identifier' })
    id: string;

    @ApiProperty({ description: 'Client Information Record ID reference' })
    @Column({ type: 'uuid', name: 'client_information_record_id' })
    clientInformationRecordId: string;

    @ManyToOne(() => ClientInformationRecordEntity, (record) => record.tempExcursionPostReleaseConfigs)
    @JoinColumn({ name: 'client_information_record_id' })
    clientInformationRecord: ClientInformationRecordEntity;

    @ApiProperty({ example: 'Complaint', description: 'How event is logged (Complaint or Deviation)' })
    @Column({ type: 'varchar', length: 50, nullable: true })
    howEventLogged: string;

    @ApiProperty({ description: 'Intake Organization ID' })
    @Column({ type: 'uuid', nullable: true, name: 'intake_organization_id' })
    intakeOrganizationId: string;

    @ApiProperty({ example: 'client.qa@example.com', description: 'Email for client QA team for excursions' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    clientQaContactEmail: string;

    @ApiProperty({ example: 'ACME-QA-SOP-123', description: 'Reference to client procedure' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    clientProcedureRef: string;

    @ApiProperty({ example: '3PL deviations and CAPA process', description: 'Notes on the process' })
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
