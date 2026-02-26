import { Injectable, NotFoundException } from '@nestjs/common';
import { PaginationQueryDto } from '@qc/shared/dto/backend';
import { ProductTestingRequirementsRepository } from '../repositories';
import { ProductTestingRequirementsEntity } from '../entities';
import { PaginatedResult } from '@qc/modules/common';

@Injectable()
export class ProductTestingRequirementsService {
    constructor(private readonly productTestingRequirementsRepository: ProductTestingRequirementsRepository) { }

    async create(data: Partial<ProductTestingRequirementsEntity>): Promise<ProductTestingRequirementsEntity> {
        const testingRequirement = this.productTestingRequirementsRepository.create(data);
        return await this.productTestingRequirementsRepository.save(testingRequirement);
    }

    async findAll(query: PaginationQueryDto): Promise<PaginatedResult<ProductTestingRequirementsEntity>> {
        const { page = 1, limit = 10 } = query;
        const offset = (page - 1) * limit;

        const [items, totalCount] = await this.productTestingRequirementsRepository.findAndCountExtended({
            where: {},
            orderBy: { field: 'testMethod', direction: 'ASC' },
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

    async findOne(id: string): Promise<ProductTestingRequirementsEntity> {
        const testingRequirement = await this.productTestingRequirementsRepository.findOneExtended({
            where: { id },
        });

        if (!testingRequirement) {
            throw new NotFoundException(`Product testing requirement with ID "${id}" not found`);
        }

        return testingRequirement;
    }

    async findByProductId(productId: string): Promise<ProductTestingRequirementsEntity[]> {
        return await this.productTestingRequirementsRepository.findAllExtended({
            where: { productId },
            orderBy: { field: 'testMethod', direction: 'ASC' },
        });
    }

    async findByProductIdAndStatus(productId: string, status: string): Promise<ProductTestingRequirementsEntity[]> {
        return await this.productTestingRequirementsRepository.findAllExtended({
            where: { productId, status },
            orderBy: { field: 'testMethod', direction: 'ASC' },
        });
    }

    async countByProductIdAndStatus(productId: string, status: string): Promise<number> {
        const items = await this.productTestingRequirementsRepository.findAllExtended({
            where: { productId, status },
        });
        return items.length;
    }

    async update(
        id: string,
        data: Partial<ProductTestingRequirementsEntity>,
    ): Promise<ProductTestingRequirementsEntity> {
        const testingRequirement = await this.findOne(id);
        Object.assign(testingRequirement, data);
        return await this.productTestingRequirementsRepository.save(testingRequirement);
    }

    async remove(id: string): Promise<void> {
        const testingRequirement = await this.findOne(id);
        await this.productTestingRequirementsRepository.remove(testingRequirement);
    }
}
