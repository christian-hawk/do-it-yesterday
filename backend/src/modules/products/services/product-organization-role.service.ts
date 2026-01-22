import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PaginationQueryDto } from '@qc/shared/dto/backend';
import { ProductOrganizationRoleRepository } from '../repositories/product-organization-role.repository';
import { ProductOrganizationRoleEntity } from '../entities/product-organization-role.entity';
import { PaginatedResult } from '@qc/modules/common';
import { OrganizationType } from '@qc/shared/enums';

@Injectable()
export class ProductOrganizationRoleService {
    constructor(private readonly productOrganizationRoleRepository: ProductOrganizationRoleRepository) { }

    async create(data: Partial<ProductOrganizationRoleEntity>): Promise<ProductOrganizationRoleEntity> {
        const existingRole = await this.productOrganizationRoleRepository.findByProductIdAndOrganizationId(
            data.productId!,
            data.organizationId!,
        );

        if (existingRole && existingRole.roleType === data.roleType) {
            throw new ConflictException(
                `Organization role already exists for product ${data.productId} and organization ${data.organizationId}`,
            );
        }

        if (data.isPrimaryForRole && data.roleType) {
            await this.clearPrimaryForRole(data.productId!, data.roleType);
        }

        const productOrganizationRole = this.productOrganizationRoleRepository.create(data);
        const savedRole = await this.productOrganizationRoleRepository.save(productOrganizationRole);

        // Return the saved role with organization relation
        return await this.findOne(savedRole.id);
    }

    async findAll(query: PaginationQueryDto): Promise<PaginatedResult<ProductOrganizationRoleEntity>> {
        const { page = 1, limit = 10 } = query;
        const offset = (page - 1) * limit;

        const [items, totalCount] = await this.productOrganizationRoleRepository.findAndCountExtended({
            where: {},
            relations: ['product', 'organization'],
            orderBy: { field: 'createdAt', direction: 'DESC' },
            limit,
            offset,
        });

        return {
            items,
            meta: {
                totalCount,
                totalPages: Math.ceil(totalCount / limit),
                currentPage: page,
                limit,
            },
        };
    }

    async findOne(id: string): Promise<ProductOrganizationRoleEntity> {
        const productOrganizationRole = await this.productOrganizationRoleRepository.findOneExtended({
            where: { id },
            relations: ['product', 'organization'],
        });

        if (!productOrganizationRole) {
            throw new NotFoundException(`Product organization role with ID "${id}" not found`);
        }

        return productOrganizationRole;
    }

    async findByProductId(productId: string): Promise<ProductOrganizationRoleEntity[]> {
        return await this.productOrganizationRoleRepository.findAllExtended({
            where: { productId },
            relations: ['organization'],
            orderBy: { field: 'createdAt', direction: 'DESC' },
        });
    }

    async findByProductIds(productIds: string[]): Promise<ProductOrganizationRoleEntity[]> {
        return await this.productOrganizationRoleRepository.findByProductIds(productIds);
    }

    async findByOrganizationId(organizationId: string): Promise<ProductOrganizationRoleEntity[]> {
        return await this.productOrganizationRoleRepository.findByOrganizationId(organizationId);
    }

    async findByProductIdAndRoleType(
        productId: string,
        roleType: OrganizationType,
    ): Promise<ProductOrganizationRoleEntity[]> {
        return await this.productOrganizationRoleRepository.findByProductIdAndRoleType(productId, roleType);
    }

    async update(id: string, data: Partial<ProductOrganizationRoleEntity>): Promise<ProductOrganizationRoleEntity> {
        const productOrganizationRole = await this.findOne(id);

        const roleTypeToCheck = data.roleType || productOrganizationRole.roleType;
        if (data.isPrimaryForRole && roleTypeToCheck) {
            await this.clearPrimaryForRole(productOrganizationRole.productId, roleTypeToCheck);
        }

        Object.assign(productOrganizationRole, data);
        const savedRole = await this.productOrganizationRoleRepository.save(productOrganizationRole);

        // Return the saved role with organization relation
        return await this.findOne(savedRole.id);
    }

    async remove(id: string): Promise<void> {
        const productOrganizationRole = await this.findOne(id);
        await this.productOrganizationRoleRepository.remove(productOrganizationRole);
    }

    private async clearPrimaryForRole(productId: string, roleType: OrganizationType): Promise<void> {
        const existingPrimaryRoles = await this.productOrganizationRoleRepository.findByProductIdRoleTypeAndPrimary(
            productId,
            roleType,
            true,
        );

        if (existingPrimaryRoles.length > 0) {
            for (const role of existingPrimaryRoles) {
                role.isPrimaryForRole = false;
                await this.productOrganizationRoleRepository.save(role);
            }
        }
    }
}
