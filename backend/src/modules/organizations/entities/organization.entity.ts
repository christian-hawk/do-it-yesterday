import { ApiProperty } from '@nestjs/swagger';
import {
    Column,
    CreateDateColumn,
    Entity,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
    DeleteDateColumn,
} from 'typeorm';
import { OrganizationType } from '@qc/shared/enums';

@Entity('organizations')
export class OrganizationEntity {
    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'Unique identifier' })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({ example: 'ACME Pharmaceuticals Canada Inc.', description: 'Name of the organization' })
    @Column({ type: 'varchar', length: 255 })
    organizationName: string;

    @ApiProperty({ example: '123 Business Parkway, Suite 400, Toronto', description: 'Address of the organization' })
    @Column({ type: 'varchar', length: 500, nullable: true })
    address: string;

    @ApiProperty({ enum: OrganizationType, example: OrganizationType.IMPORTER, description: 'Type of organization' })
    @Column({
        type: 'enum',
        enum: OrganizationType,
        enumName: 'organization_type_enum',
    })
    organizationType: OrganizationType;

    @ApiProperty({ example: '3-001234 - B', description: 'Drug Establishment Licence Number' })
    @Column({ type: 'varchar', length: 100, nullable: true })
    delNumber: string;

    @ApiProperty({ description: 'NHP Site Licence Number' })
    @Column({ type: 'varchar', length: 100, nullable: true })
    nhpSiteLicence: string;

    @ApiProperty({ description: 'Medical Device Establishment Licence Number' })
    @Column({ type: 'varchar', length: 100, nullable: true })
    mdelNumber: string;

    @ApiProperty({ description: "Dealer's Licence Number" })
    @Column({ type: 'varchar', length: 100, nullable: true })
    dealersLicence: string;

    @ApiProperty({ description: 'General notes for the organization' })
    @Column({ type: 'text', nullable: true })
    notes: string;

    @ApiProperty({ description: 'Links organization to specific client information record' })
    @Column({ type: 'uuid' })
    clientInformationRecordId: string;

    @ApiProperty({ description: 'Timestamp when the record was created' })
    @CreateDateColumn({ type: 'timestamp' })
    createdAt: Date;

    @ApiProperty({ description: 'Timestamp when the record was last updated' })
    @UpdateDateColumn({ type: 'timestamp' })
    updatedAt: Date;

    @ApiProperty({ description: 'Timestamp when the record was deleted (soft delete)' })
    @DeleteDateColumn({ type: 'timestamp', nullable: true })
    deletedAt: Date | null;
} 