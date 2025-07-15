import { Injectable, NotFoundException } from '@nestjs/common';
import { PaginationQueryDto } from '@qc/shared/dto/backend';
import { ChangeControlFormsRepository } from '../repositories';
import { ChangeControlFormsEntity } from '../entities';
import { PaginatedResult } from '@qc/modules/common';

@Injectable()
export class ChangeControlFormsService {
    constructor(
        private readonly changeControlFormsRepository: ChangeControlFormsRepository,
    ) {}

    async create(data: Partial<ChangeControlFormsEntity>): Promise<ChangeControlFormsEntity> {
        const changeControlForm = this.changeControlFormsRepository.create(data);
        return await this.changeControlFormsRepository.save(changeControlForm);
    }

    async findAll(query: PaginationQueryDto): Promise<PaginatedResult<ChangeControlFormsEntity>> {
        const { page = 1, limit = 10 } = query;
        const offset = (page - 1) * limit;

        const [items, totalCount] = await this.changeControlFormsRepository.findAndCountExtended({
            where: {},
            orderBy: { field: 'ccfNumber', direction: 'ASC' },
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

    async findOne(id: string): Promise<ChangeControlFormsEntity> {
        const changeControlForm = await this.changeControlFormsRepository.findOneExtended({
            where: { id },
        });

        if (!changeControlForm) {
            throw new NotFoundException(`Change control form with ID "${id}" not found`);
        }

        return changeControlForm;
    }

    async findByProductId(productId: string): Promise<ChangeControlFormsEntity[]> {
        return await this.changeControlFormsRepository.findAllExtended({
            where: { productId },
            orderBy: { field: 'ccfNumber', direction: 'ASC' },
        });
    }

    async update(id: string, data: Partial<ChangeControlFormsEntity>): Promise<ChangeControlFormsEntity> {
        const changeControlForm = await this.findOne(id);
        Object.assign(changeControlForm, data);
        return await this.changeControlFormsRepository.save(changeControlForm);
    }

    async remove(id: string): Promise<void> {
        const changeControlForm = await this.findOne(id);
        await this.changeControlFormsRepository.remove(changeControlForm);
    }
} 