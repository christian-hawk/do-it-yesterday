import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { PaginationQueryDto } from '@qc/shared/dto/backend';
import { PaginatedResult } from '@qc/modules/common';
import { ProductPreservativeEntity } from '../entities';
import { ProductPreservativesRepository } from '../repositories/product-preservatives.repository';

@Injectable()
export class ProductPreservativesService {
    private readonly logger = new Logger(ProductPreservativesService.name);

    constructor(private readonly productPreservativesRepository: ProductPreservativesRepository) { }

    async create(data: Partial<ProductPreservativeEntity>): Promise<ProductPreservativeEntity> {
        const preservative = this.productPreservativesRepository.create(data);
        return await this.productPreservativesRepository.save(preservative);
    }

    async findAll(query: PaginationQueryDto): Promise<PaginatedResult<ProductPreservativeEntity>> {
        const { page = 1, limit = 10 } = query;
        const offset = (page - 1) * limit;

        const [items, totalCount] = await this.productPreservativesRepository.findAndCountExtended({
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

    async findOne(id: string): Promise<ProductPreservativeEntity> {
        const preservative = await this.productPreservativesRepository.findOneExtended({
            where: { id },
        });

        if (!preservative) {
            throw new NotFoundException(`Product preservative with ID "${id}" not found`);
        }

        return preservative;
    }

    async findByProductId(productId: string): Promise<ProductPreservativeEntity[]> {
        return await this.productPreservativesRepository.findAllExtended({
            where: { productId },
            orderBy: { field: 'createdAt', direction: 'DESC' },
        });
    }

    async update(id: string, data: Partial<ProductPreservativeEntity>): Promise<ProductPreservativeEntity> {
        const preservative = await this.findOne(id);
        Object.assign(preservative, data);
        return await this.productPreservativesRepository.save(preservative);
    }

    async remove(id: string): Promise<void> {
        const preservative = await this.findOne(id);
        await this.productPreservativesRepository.remove(preservative);
    }
}
