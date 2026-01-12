import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { ProductOrganizationRoleEntity } from '../entities/product-organization-role.entity';
import { OrganizationType } from '@qc/shared/enums';

@Injectable()
export class ProductOrganizationRoleRepository extends BaseRepository<ProductOrganizationRoleEntity> {
    protected entityAlias = 'product_organization_role';
    protected allowedIncludeKeys: ReadonlyArray<keyof ProductOrganizationRoleEntity> = ['product', 'organization'];

    constructor(
        @InjectRepository(ProductOrganizationRoleEntity)
        repository: Repository<ProductOrganizationRoleEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }

    async findByProductId(productId: string): Promise<ProductOrganizationRoleEntity[]> {
        return await this.findAllExtended({
            where: { productId },
            orderBy: { field: 'createdAt', direction: 'DESC' },
        });
    }

    async findByProductIds(productIds: string[]): Promise<ProductOrganizationRoleEntity[]> {
        if (!Array.isArray(productIds) || productIds.length === 0) {
            return [];
        }

        const alias = this.entityAlias;
        const query = this.createQueryBuilder(alias)
            .leftJoinAndSelect(`${alias}.organization`, `${alias}_organization`)
            .where(`${alias}.productId IN (:...productIds)`, { productIds })
            .andWhere(`${alias}.deletedAt IS NULL`)
            .orderBy(`${alias}.createdAt`, 'DESC');

        return query.getMany();
    }

    async findByOrganizationId(organizationId: string): Promise<ProductOrganizationRoleEntity[]> {
        return await this.findAllExtended({
            where: { organizationId },
            orderBy: { field: 'createdAt', direction: 'DESC' },
        });
    }

    async findByProductIdAndOrganizationId(
        productId: string,
        organizationId: string,
    ): Promise<ProductOrganizationRoleEntity | null> {
        return await this.findOneExtended({
            where: { productId, organizationId },
        });
    }

    async findByProductIdAndRoleType(
        productId: string,
        roleType: OrganizationType,
    ): Promise<ProductOrganizationRoleEntity[]> {
        return await this.findAllExtended({
            where: { productId, roleType },
            orderBy: { field: 'createdAt', direction: 'DESC' },
        });
    }

    async findByProductIdRoleTypeAndPrimary(
        productId: string,
        roleType: OrganizationType,
        isPrimaryForRole: boolean,
    ): Promise<ProductOrganizationRoleEntity[]> {
        return await this.findAllExtended({
            where: { productId, roleType, isPrimaryForRole },
            orderBy: { field: 'createdAt', direction: 'DESC' },
        });
    }

    async findWithProductAndOrganization(productId: string): Promise<ProductOrganizationRoleEntity[]> {
        return await this.findAllExtended({
            where: { productId },
            relations: ['product', 'organization'],
            orderBy: { field: 'createdAt', direction: 'DESC' },
        });
    }

    async removeByProductIdAndOrganizationId(productId: string, organizationId: string): Promise<void> {
        const role = await this.findByProductIdAndOrganizationId(productId, organizationId);
        if (role) {
            await this.remove(role);
        }
    }
}
