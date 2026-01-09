import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { PaginationQueryDto } from '@qc/shared/dto/backend';
import { PaginatedResult } from '@qc/modules/common';
import { ProductProcessValidationEntity } from '../entities/product-process-validation.entity';
import { ProductProcessValidationsRepository } from '../repositories/product-process-validations.repository';

@Injectable()
export class ProductProcessValidationsService {
    private readonly logger = new Logger(ProductProcessValidationsService.name);

    constructor(private readonly productProcessValidationsRepository: ProductProcessValidationsRepository) { }

    async create(data: Partial<ProductProcessValidationEntity>): Promise<ProductProcessValidationEntity> {
        const entity = this.productProcessValidationsRepository.create(data);
        return await this.productProcessValidationsRepository.save(entity);
    }

    async findAll(query: PaginationQueryDto): Promise<PaginatedResult<ProductProcessValidationEntity>> {
        const { page = 1, limit = 10 } = query;
        const offset = (page - 1) * limit;

        const [items, totalCount] = await this.productProcessValidationsRepository.findAndCountExtended({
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

    async findOne(id: string): Promise<ProductProcessValidationEntity> {
        const entity = await this.productProcessValidationsRepository.findOneExtended({
            where: { id },
        });

        if (!entity) {
            throw new NotFoundException(`Product process validation with ID "${id}" not found`);
        }

        return entity;
    }

    async findByProductId(productId: string): Promise<ProductProcessValidationEntity[]> {
        return await this.productProcessValidationsRepository.findAllExtended({
            where: { productId },
            orderBy: { field: 'createdAt', direction: 'DESC' },
        });
    }

    async update(id: string, data: Partial<ProductProcessValidationEntity>): Promise<ProductProcessValidationEntity> {
        const entity = await this.findOne(id);
        Object.assign(entity, data);
        return await this.productProcessValidationsRepository.save(entity);
    }

    async remove(id: string): Promise<void> {
        const entity = await this.findOne(id);
        await this.productProcessValidationsRepository.remove(entity);
    }
}
