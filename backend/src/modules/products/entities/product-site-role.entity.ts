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
import { SiteRoleType } from '@qc/shared/enums';
import { ProductEntity } from './product.entity';
import { SiteEntity } from '@qc/modules/sites/entities';

@Entity('product_site_roles')
export class ProductSiteRoleEntity {
    @PrimaryGeneratedColumn('uuid')
    @ApiProperty({ description: 'Unique identifier' })
    id: string;

    @ApiProperty({ description: 'Product reference', type: () => ProductEntity })
    @ManyToOne(() => ProductEntity, (product) => product.productSiteRoles)
    @JoinColumn()
    product: ProductEntity;

    @ApiProperty({ description: 'Site reference', type: () => SiteEntity })
    @ManyToOne(() => SiteEntity)
    @JoinColumn()
    site: SiteEntity;

    @ApiProperty({ example: SiteRoleType.FABRICATOR, description: 'Role type for this site', enum: SiteRoleType })
    @Column({ type: 'enum', enum: SiteRoleType, enumName: 'site_role_type_enum' })
    roleType: SiteRoleType;

    @ApiProperty({ example: true, description: 'If multiple sites for same role, indicates primary' })
    @Column({ type: 'boolean', default: false })
    isPrimarySiteForRole: boolean;

    @ApiProperty({ example: 'Specific notes for this site role', description: 'Notes' })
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
