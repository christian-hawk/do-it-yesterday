import { ApiProperty } from '@nestjs/swagger';
import {
    Column,
    CreateDateColumn,
    Entity,
    JoinColumn,
    ManyToOne,
    OneToMany,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
    DeleteDateColumn,
} from 'typeorm';
import { OrganizationEntity } from '@qc/modules/organizations/entities';
import { ProductSiteRoleEntity } from './product-site-role.entity';

@Entity('products')
export class ProductEntity {
    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'Unique identifier' })
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ApiProperty({ example: 'MediProduct', description: 'Official name of the product' })
    @Column({ type: 'varchar', length: 255, unique: true })
    productName: string;

    @ApiProperty({ example: 'MPD-123', description: 'Alternate name or research code' })
    @Column({ type: 'varchar', length: 255, nullable: true })
    alternateName: string;

    @ApiProperty({ description: 'Marketing Authorization Holder' })
    @Column({ type: 'uuid', nullable: true })
    mahOrganizationId: string;

    @ManyToOne(() => OrganizationEntity)
    @JoinColumn({ name: 'mah_organization_id' })
    mahOrganization: OrganizationEntity;

    @ApiProperty({ description: 'Notes on product discontinuation/status' })
    @Column({ type: 'text', nullable: true })
    discontinuationNotes: string;

    @ApiProperty({ description: 'Notes on HC approval and launch dates' })
    @Column({ type: 'text', nullable: true })
    approvalLaunchNotes: string;

    @ApiProperty({ description: 'Links product to specific client information record' })
    @Column({ type: 'uuid' })
    clientInformationRecordId: string;

    @OneToMany(() => ProductSiteRoleEntity, (productSiteRole) => productSiteRole.product)
    productSiteRoles: ProductSiteRoleEntity[];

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