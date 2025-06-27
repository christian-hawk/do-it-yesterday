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
import { OrganizationType } from '@qc/shared/enums';
import { ProductEntity } from './product.entity';
import { OrganizationEntity } from '@qc/modules/organizations/entities';

@Entity('product_organization_roles')
export class ProductOrganizationRoleEntity {
    @PrimaryGeneratedColumn('uuid')
    @ApiProperty({ description: 'Unique identifier' })
    id: string;

    @ApiProperty({ description: 'Product ID' })
    @Column({ type: 'uuid', name: 'product_id' })
    productId: string;

    @ApiProperty({ description: 'Product reference', type: () => ProductEntity })
    @ManyToOne(() => ProductEntity, (product) => product.productOrganizationRoles)
    @JoinColumn({ name: 'product_id' })
    product: ProductEntity;

    @ApiProperty({ description: 'Organization ID' })
    @Column({ type: 'uuid', name: 'organization_id' })
    organizationId: string;

    @ApiProperty({ description: 'Organization reference', type: () => OrganizationEntity })
    @ManyToOne(() => OrganizationEntity)
    @JoinColumn({ name: 'organization_id' })
    organization: OrganizationEntity;

    @ApiProperty({ example: 'FABRICATOR', description: 'Role type for this organization', enum: OrganizationType })
    @Column({ type: 'enum', enum: OrganizationType, enumName: 'organization_type_enum', name: 'role_type' })
    roleType: OrganizationType;

    @ApiProperty({ example: true, description: 'If multiple organizations for same role, indicates primary' })
    @Column({ type: 'boolean', default: false, name: 'is_primary_for_role' })
    isPrimaryForRole: boolean;

    @ApiProperty({ example: 'Specific notes for this organization role', description: 'Notes' })
    @Column({ type: 'text', nullable: true })
    notes: string;

    @ApiProperty({ description: 'Creation date' })
    @CreateDateColumn({ type: 'timestamp', name: 'created_at' })
    createdAt: Date;

    @ApiProperty({ description: 'Last update date' })
    @UpdateDateColumn({ type: 'timestamp', name: 'updated_at' })
    updatedAt: Date;

    @ApiProperty({ description: 'Timestamp when the record was deleted (soft delete)' })
    @DeleteDateColumn({ type: 'timestamp', nullable: true, name: 'deleted_at' })
    deletedAt: Date | null;
} 