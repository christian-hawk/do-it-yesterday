import { ApiProperty } from '@nestjs/swagger';
import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn, DeleteDateColumn } from 'typeorm';

@Entity('sites')
export class SiteEntity {
    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'Unique identifier' })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({ example: 'MANUFACTURECO EUROPE S.p.A.', description: 'Name of the site' })
    @Column({ type: 'varchar', length: 255 })
    siteName: string;

    @ApiProperty({ example: '123 Industrial Zone, Milan', description: 'Address of the site' })
    @Column({ type: 'varchar', length: 500, nullable: true })
    address: string;

    @ApiProperty({ example: 'Italy', description: 'Country of the site' })
    @Column({ type: 'varchar', length: 100, nullable: true })
    country: string;

    @ApiProperty({ description: 'Has Drug Establishment Licence' })
    @Column({ type: 'boolean', default: false })
    hasDel: boolean;

    @ApiProperty({ description: 'Has NHP Site Licence' })
    @Column({ type: 'boolean', default: false })
    hasNhpSiteLicence: boolean;

    @ApiProperty({ description: 'Has Medical Device Establishment Licence' })
    @Column({ type: 'boolean', default: false })
    hasMdel: boolean;

    @ApiProperty({ description: 'Is site in an MRA country' })
    @Column({ type: 'boolean', default: false })
    isMra: boolean;

    @ApiProperty({ description: 'General notes for the site' })
    @Column({ type: 'text', nullable: true })
    notes: string;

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
