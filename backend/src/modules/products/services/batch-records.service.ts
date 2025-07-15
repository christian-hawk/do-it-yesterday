import { Injectable, NotFoundException } from '@nestjs/common';
import { PaginationQueryDto } from '@qc/shared/dto/backend';
import { BatchRecordsRepository } from '../repositories';
import { BatchRecordsEntity } from '../entities';
import { PaginatedResult } from '@qc/modules/common';

@Injectable()
export class BatchRecordsService {
    constructor(
        private readonly batchRecordsRepository: BatchRecordsRepository,
    ) {}

    async create(data: Partial<BatchRecordsEntity>): Promise<BatchRecordsEntity> {
        const batchRecord = this.batchRecordsRepository.create(data);
        return await this.batchRecordsRepository.save(batchRecord);
    }

    async findAll(query: PaginationQueryDto): Promise<PaginatedResult<BatchRecordsEntity>> {
        const { page = 1, limit = 10 } = query;
        const offset = (page - 1) * limit;

        const [items, totalCount] = await this.batchRecordsRepository.findAndCountExtended({
            where: {},
            orderBy: { field: 'batchNumber', direction: 'ASC' },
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

    async findOne(id: string): Promise<BatchRecordsEntity> {
        const batchRecord = await this.batchRecordsRepository.findOneExtended({
            where: { id },
        });

        if (!batchRecord) {
            throw new NotFoundException(`Batch record with ID "${id}" not found`);
        }

        return batchRecord;
    }

    async findByProductId(productId: string): Promise<BatchRecordsEntity[]> {
        return await this.batchRecordsRepository.findAllExtended({
            where: { productId },
            orderBy: { field: 'batchNumber', direction: 'ASC' },
        });
    }

    async update(id: string, data: Partial<BatchRecordsEntity>): Promise<BatchRecordsEntity> {
        const batchRecord = await this.findOne(id);
        Object.assign(batchRecord, data);
        return await this.batchRecordsRepository.save(batchRecord);
    }

    async remove(id: string): Promise<void> {
        const batchRecord = await this.findOne(id);
        await this.batchRecordsRepository.remove(batchRecord);
    }
} 