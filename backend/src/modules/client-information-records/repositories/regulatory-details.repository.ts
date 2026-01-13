import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { RegulatoryDetailsEntity } from '../entities';

@Injectable()
export class RegulatoryDetailsRepository extends BaseRepository<RegulatoryDetailsEntity> {
    protected entityAlias = 'regulatoryDetails';
    protected allowedIncludeKeys: ReadonlyArray<keyof RegulatoryDetailsEntity> = [];

    constructor(
        @InjectRepository(RegulatoryDetailsEntity)
        repository: Repository<RegulatoryDetailsEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }

    async findByClientInformationRecordId(clientInformationRecordId: string): Promise<RegulatoryDetailsEntity[]> {
        return await this.find({
            where: { clientInformationRecordId },
            order: { createdAt: 'DESC' },
        });
    }

    async findByClientInformationRecordIdWithPagination(
        clientInformationRecordId: string,
        page: number = 1,
        limit: number = 10,
    ): Promise<{ data: RegulatoryDetailsEntity[]; total: number }> {
        const [data, total] = await this.findAndCount({
            where: { clientInformationRecordId },
            order: { createdAt: 'DESC' },
            skip: (page - 1) * limit,
            take: limit,
        });

        return { data, total };
    }
}
