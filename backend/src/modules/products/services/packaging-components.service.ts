import { Injectable, NotFoundException } from '@nestjs/common';
import { PaginationQueryDto } from '@qc/shared/dto/backend';
import { PackagingComponentsRepository } from '../repositories';
import { PackagingComponentsEntity } from '../entities';
import { PaginatedResult } from '@qc/modules/common';

@Injectable()
export class PackagingComponentsService {
    constructor(
        private readonly packagingComponentsRepository: PackagingComponentsRepository,
    ) {}

    async create(data: Partial<PackagingComponentsEntity>): Promise<PackagingComponentsEntity> {
        const packagingComponent = this.packagingComponentsRepository.create(data);
        return await this.packagingComponentsRepository.save(packagingComponent);
    }

    async findAll(query: PaginationQueryDto): Promise<PaginatedResult<PackagingComponentsEntity>> {
        const { page = 1, limit = 10 } = query;
        const offset = (page - 1) * limit;

        const [items, totalCount] = await this.packagingComponentsRepository.findAndCountExtended({
            where: {},
            orderBy: { field: 'componentNumberCode', direction: 'ASC' },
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

    async findOne(id: string): Promise<PackagingComponentsEntity> {
        const packagingComponent = await this.packagingComponentsRepository.findOneExtended({
            where: { id },
        });

        if (!packagingComponent) {
            throw new NotFoundException(`Packaging component with ID "${id}" not found`);
        }

        return packagingComponent;
    }

    async findByProductId(productId: string): Promise<PackagingComponentsEntity[]> {
        return await this.packagingComponentsRepository.findAllExtended({
            where: { productId },
            orderBy: { field: 'componentNumberCode', direction: 'ASC' },
        });
    }

    async update(id: string, data: Partial<PackagingComponentsEntity>): Promise<PackagingComponentsEntity> {
        const packagingComponent = await this.findOne(id);
        Object.assign(packagingComponent, data);
        return await this.packagingComponentsRepository.save(packagingComponent);
    }

    async remove(id: string): Promise<void> {
        const packagingComponent = await this.findOne(id);
        await this.packagingComponentsRepository.remove(packagingComponent);
    }
} 