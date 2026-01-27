import { ApiProperty } from '@nestjs/swagger';
import {
    Column,
    CreateDateColumn,
    Entity,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
} from 'typeorm';
import { ClientInformationRecordEntity } from './client-information-record.entity';
import { UserEntity } from '@qc/modules/users/entities';

export enum ChangeType {
    CREATED = 'CREATED',
    UPDATED = 'UPDATED',
    DELETED = 'DELETED',
    ADDED = 'ADDED',
    REMOVED = 'REMOVED',
}

export enum ChangeCategory {
    BASIC_INFO = 'BASIC_INFO',
    GENERAL_OVERVIEW = 'GENERAL_OVERVIEW',
    LICENSABLE_ACTIVITIES = 'LICENSABLE_ACTIVITIES',
    PRODUCT_STORAGE = 'PRODUCT_STORAGE',
    DOCUMENT_APPROVAL = 'DOCUMENT_APPROVAL',
    PRODUCTS = 'PRODUCTS',
    ORGANIZATIONS = 'ORGANIZATIONS',
    CONTACTS = 'CONTACTS',
    PROCESS_CONFIG = 'PROCESS_CONFIG',
    OTHER = 'OTHER',
}

@Entity('cir_version_changes')
export class CirVersionChangeEntity {
    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'Unique identifier' })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({ description: 'Client Information Record ID' })
    @Column({ type: 'uuid', name: 'client_information_record_id' })
    clientInformationRecordId: string;

    @ManyToOne(() => ClientInformationRecordEntity)
    @JoinColumn({ name: 'client_information_record_id' })
    clientInformationRecord: ClientInformationRecordEntity;

    @ApiProperty({ description: 'Major version number' })
    @Column({ type: 'integer', name: 'version_major' })
    versionMajor: number;

    @ApiProperty({ description: 'Minor version number' })
    @Column({ type: 'integer', name: 'version_minor' })
    versionMinor: number;

    @ApiProperty({
        enum: ChangeType,
        description: 'Type of change',
        example: ChangeType.UPDATED,
    })
    @Column({
        type: 'enum',
        enum: ChangeType,
        name: 'change_type',
    })
    changeType: ChangeType;

    @ApiProperty({ description: 'Field name that was changed' })
    @Column({ type: 'varchar', length: 255, name: 'field_name' })
    fieldName: string;

    @ApiProperty({ description: 'Human-readable field label' })
    @Column({ type: 'varchar', length: 255, nullable: true, name: 'field_label' })
    fieldLabel: string;

    @ApiProperty({ description: 'Old value before change' })
    @Column({ type: 'text', nullable: true, name: 'old_value' })
    oldValue: string;

    @ApiProperty({ description: 'New value after change' })
    @Column({ type: 'text', nullable: true, name: 'new_value' })
    newValue: string;

    @ApiProperty({ description: 'User-provided version comment', required: false })
    @Column({ type: 'text', nullable: true, name: 'comment' })
    comment: string;

    @ApiProperty({
        enum: ChangeCategory,
        description: 'Category of change',
        example: ChangeCategory.BASIC_INFO,
    })
    @Column({
        type: 'enum',
        enum: ChangeCategory,
        nullable: true,
        name: 'change_category',
    })
    changeCategory: ChangeCategory;

    @ApiProperty({ description: 'User who made the change' })
    @Column({ type: 'uuid', nullable: true, name: 'created_by' })
    createdBy: string;

    @ManyToOne(() => UserEntity)
    @JoinColumn({ name: 'created_by' })
    creator: UserEntity;

    @ApiProperty({ description: 'Timestamp when the change was recorded' })
    @CreateDateColumn({ type: 'timestamp', name: 'created_at' })
    createdAt: Date;
}
