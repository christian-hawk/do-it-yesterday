import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { PaginationQueryDto } from '@qc/shared/dto/backend';
import { ProductSampleRequirementsRepository } from '../repositories';
import { ProductSampleRequirementsEntity } from '../entities';
import { PaginatedResult } from '@qc/modules/common';

@Injectable()
export class ProductSampleRequirementsService {
    private readonly logger = new Logger(ProductSampleRequirementsService.name);

    constructor(private readonly productSampleRequirementsRepository: ProductSampleRequirementsRepository) {}

    async create(data: Partial<ProductSampleRequirementsEntity>): Promise<ProductSampleRequirementsEntity> {
        const sampleRequirement = this.productSampleRequirementsRepository.create(data);
        return await this.productSampleRequirementsRepository.save(sampleRequirement);
    }

    async findAll(query: PaginationQueryDto): Promise<PaginatedResult<ProductSampleRequirementsEntity>> {
        const { page = 1, limit = 10 } = query;
        const offset = (page - 1) * limit;

        const [items, totalCount] = await this.productSampleRequirementsRepository.findAndCountExtended({
            where: {},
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

    async findOne(id: string): Promise<ProductSampleRequirementsEntity> {
        const sampleRequirement = await this.productSampleRequirementsRepository.findOneExtended({
            where: { id },
        });

        if (!sampleRequirement) {
            throw new NotFoundException(`Product sample requirement with ID "${id}" not found`);
        }

        return sampleRequirement;
    }

    async findByProductId(productId: string): Promise<ProductSampleRequirementsEntity[]> {
        return await this.productSampleRequirementsRepository.findAllExtended({
            where: { productId },
            orderBy: { field: 'createdAt', direction: 'DESC' },
        });
    }

    async update(id: string, data: Partial<ProductSampleRequirementsEntity>): Promise<ProductSampleRequirementsEntity> {
        const sampleRequirement = await this.findOne(id);
        Object.assign(sampleRequirement, data);
        return await this.productSampleRequirementsRepository.save(sampleRequirement);
    }

    async remove(id: string): Promise<void> {
        const sampleRequirement = await this.findOne(id);
        await this.productSampleRequirementsRepository.remove(sampleRequirement);
    }
}
