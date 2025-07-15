import { Injectable, NotFoundException } from '@nestjs/common';
import { PaginationQueryDto } from '@qc/shared/dto/backend';
import { DeviationsRepository } from '../repositories';
import { DeviationsEntity } from '../entities';
import { PaginatedResult } from '@qc/modules/common';

@Injectable()
export class DeviationsService {
    constructor(
        private readonly deviationsRepository: DeviationsRepository,
    ) {}

    async create(data: Partial<DeviationsEntity>): Promise<DeviationsEntity> {
        const deviation = this.deviationsRepository.create(data);
        return await this.deviationsRepository.save(deviation);
    }

    async findAll(query: PaginationQueryDto): Promise<PaginatedResult<DeviationsEntity>> {
        const { page = 1, limit = 10 } = query;
        const offset = (page - 1) * limit;

        const [items, totalCount] = await this.deviationsRepository.findAndCountExtended({
            where: {},
            orderBy: { field: 'deviationNumber', direction: 'ASC' },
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

    async findOne(id: string): Promise<DeviationsEntity> {
        const deviation = await this.deviationsRepository.findOneExtended({
            where: { id },
        });

        if (!deviation) {
            throw new NotFoundException(`Deviation with ID "${id}" not found`);
        }

        return deviation;
    }

    async findByProductId(productId: string): Promise<DeviationsEntity[]> {
        return await this.deviationsRepository.findAllExtended({
            where: { productId },
            orderBy: { field: 'deviationNumber', direction: 'ASC' },
        });
    }

    async update(id: string, data: Partial<DeviationsEntity>): Promise<DeviationsEntity> {
        const deviation = await this.findOne(id);
        Object.assign(deviation, data);
        return await this.deviationsRepository.save(deviation);
    }

    async remove(id: string): Promise<void> {
        const deviation = await this.findOne(id);
        await this.deviationsRepository.remove(deviation);
    }
} 