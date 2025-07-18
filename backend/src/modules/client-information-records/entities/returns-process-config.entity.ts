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

    @ApiProperty({ example: true, description: 'Does Client have a NO RETURN Policy?' })
    @Column({ type: 'boolean', nullable: true, name: 'has_no_return_policy' })
    hasNoReturnPolicy: boolean;

    @ApiProperty({ example: true, description: "Is the 3PL/Warehouse's Returns Form Used?" })
    @Column({ type: 'boolean', nullable: true, name: 'uses_warehouse_returns_form' })
    usesWarehouseReturnsForm: boolean;

    @ApiProperty({
        example:
            'Potential return to stock after assessment by Q&C. Note no return to stock is permitted for sterile products.',
        description: 'Comments for NO RETURN Policy',
    })
    @Column({ type: 'text', nullable: true, name: 'no_return_policy_comments' })
    noReturnPolicyComments: string;

    @ApiProperty({
        example:
            'For a potential return to stock, Q&C uses Returned Product Form QR-022, using Lynden Product Return Inspection Report W-022 as a supporting document.',
        description: 'Comments for 3PL/Warehouse Returns Form',
    })
    @Column({ type: 'text', nullable: true, name: 'warehouse_returns_form_comments' })
    warehouseReturnsFormComments: string;

    @ApiProperty({
        example:
            'Where a temperature excursion (or potential excursion) is associated with the return, refer to Section 3.7 of this client information record.',
        description: 'Notes on returns process',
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
