import { ApiProperty } from '@nestjs/swagger';
import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn, DeleteDateColumn } from 'typeorm';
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

    @ApiProperty({ example: 'Canada', description: 'Country of the organization' })
    @Column({ type: 'varchar', length: 100, nullable: true, name: 'country' })
    country: string;

    @ApiProperty({ enum: OrganizationType, example: OrganizationType.IMPORTER, description: 'Type of organization' })
    @Column({
        type: 'enum',
        enum: OrganizationType,
        enumName: 'organization_type_enum',
        name: 'organization_type',
    })
    organizationType: OrganizationType;

    @ApiProperty({ example: '3-001234 - B', description: 'Drug Establishment Licence Number' })
    @Column({ type: 'varchar', length: 100, nullable: true, name: 'del_number' })
    delNumber: string;

    @ApiProperty({ description: 'Has Drug Establishment Licence' })
    @Column({ type: 'boolean', default: false, name: 'has_del' })
    hasDel: boolean;

    @ApiProperty({ description: 'NHP Site Licence Number' })
    @Column({ type: 'varchar', length: 100, nullable: true, name: 'nhp_site_licence' })
    nhpSiteLicence: string;

    @ApiProperty({ description: 'Has NHP Site Licence' })
    @Column({ type: 'boolean', default: false, name: 'has_nhp_site_licence' })
    hasNhpSiteLicence: boolean;

    @ApiProperty({ description: 'Medical Device Establishment Licence Number' })
    @Column({ type: 'varchar', length: 100, nullable: true, name: 'mdel_number' })
    mdelNumber: string;

    @ApiProperty({ description: 'Has Medical Device Establishment Licence' })
    @Column({ type: 'boolean', default: false, name: 'has_mdel' })
    hasMdel: boolean;

    @ApiProperty({ description: "Dealer's Licence Number" })
    @Column({ type: 'varchar', length: 100, nullable: true, name: 'dealers_licence' })
    dealersLicence: string;

    @ApiProperty({ description: 'Has Dealers Licence' })
    @Column({ type: 'boolean', default: false, name: 'has_dealers_licence' })
    hasDealersLicence: boolean;

    @ApiProperty({ description: 'Is organization in an MRA country' })
    @Column({ type: 'boolean', default: false, name: 'is_mra' })
    isMra: boolean;

    @ApiProperty({ description: 'General notes for the organization' })
    @Column({ type: 'text', nullable: true })
    notes: string;

    @ApiProperty({ description: 'Timestamp when the record was created' })
    @CreateDateColumn({ type: 'timestamp', name: 'created_at' })
    createdAt: Date;

    @ApiProperty({ description: 'Timestamp when the record was last updated' })
    @UpdateDateColumn({ type: 'timestamp', name: 'updated_at' })
    updatedAt: Date;

    @ApiProperty({ description: 'Timestamp when the record was deleted (soft delete)' })
    @DeleteDateColumn({ type: 'timestamp', nullable: true, name: 'deleted_at' })
    deletedAt: Date | null;
}
