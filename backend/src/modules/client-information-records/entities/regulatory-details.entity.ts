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
import { ClientInformationRecordEntity } from './client-information-record.entity';

@Entity('regulatory_details')
export class RegulatoryDetailsEntity {
    @PrimaryGeneratedColumn('uuid')
    @ApiProperty({ description: 'Unique identifier' })
    id: string;

    @ApiProperty({ description: 'Client Information Record ID reference' })
    @Column({ type: 'uuid', name: 'client_information_record_id' })
    clientInformationRecordId: string;

    @ManyToOne(() => ClientInformationRecordEntity, (record) => record.regulatoryDetails)
    @JoinColumn({ name: 'client_information_record_id' })
    clientInformationRecord: ClientInformationRecordEntity;

    @ApiProperty({ description: 'Does Q&C Regulatory manage the product life cycle?' })
    @Column({ type: 'boolean', default: false, name: 'qc_manages_product_life_cycle' })
    qcManagesProductLifeCycle: boolean;

    @ApiProperty({ description: 'Does Q&C Regulatory review Master Documents?' })
    @Column({ type: 'boolean', default: false, name: 'qc_reviews_master_documents' })
    qcReviewsMasterDocuments: boolean;

    @ApiProperty({ description: 'Does Q&C Regulatory manage the DEL?' })
    @Column({ type: 'boolean', default: false, name: 'qc_manages_del' })
    qcManagesDel: boolean;

    @ApiProperty({ description: 'Combined comments from the regulatory section fields.' })
    @Column({ type: 'text', nullable: true })
    comments: string;

    @ApiProperty({ description: 'General notes from the regulatory details section.' })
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
