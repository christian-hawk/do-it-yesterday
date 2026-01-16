import { Injectable, NotFoundException } from '@nestjs/common';
import { RegulatoryDetailsRepository } from '../repositories/regulatory-details.repository';
import { RegulatoryDetailsEntity } from '../entities';
import { PaginatedResult } from '@qc/modules/common';

@Injectable()
export class RegulatoryDetailsService {
    constructor(private readonly regulatoryDetailsRepository: RegulatoryDetailsRepository) { }

    async create(createData: Partial<RegulatoryDetailsEntity>): Promise<RegulatoryDetailsEntity> {
        const entity = this.regulatoryDetailsRepository.create(createData);
        return await this.regulatoryDetailsRepository.save(entity);
    }

    async findAllByClientRecord(
        clientInformationRecordId: string,
        page: number = 1,
        limit: number = 10,
    ): Promise<PaginatedResult<RegulatoryDetailsEntity>> {
        const { data, total } = await this.regulatoryDetailsRepository.findByClientInformationRecordIdWithPagination(
            clientInformationRecordId,
            page,
            limit,
        );

        return {
            items: data,
            meta: {
                totalCount: total,
                totalPages: Math.ceil(total / limit),
                currentPage: page,
                limit,
            },
        };
    }

    async findOne(id: string): Promise<RegulatoryDetailsEntity> {
        const details = await this.regulatoryDetailsRepository.findOne({ where: { id } });

        if (!details) {
            throw new NotFoundException(`Regulatory details with ID ${id} not found`);
        }

        return details;
    }

    async update(id: string, updateData: Partial<RegulatoryDetailsEntity>): Promise<RegulatoryDetailsEntity> {
        const details = await this.findOne(id);
        Object.assign(details, updateData);
        return await this.regulatoryDetailsRepository.save(details);
    }

    async remove(id: string): Promise<void> {
        await this.findOne(id);
        await this.regulatoryDetailsRepository.delete(id);
    }
}
