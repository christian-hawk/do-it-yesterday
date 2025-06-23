import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { AnnualActivitiesConfigEntity } from '../entities/annual-activities-config.entity';

@Injectable()
export class AnnualActivitiesConfigRepository extends BaseRepository<AnnualActivitiesConfigEntity> {
    protected entityAlias = 'annualActivitiesConfig';
    protected allowedIncludeKeys: ReadonlyArray<keyof AnnualActivitiesConfigEntity> = [];

    constructor(
        @InjectRepository(AnnualActivitiesConfigEntity)
        repository: Repository<AnnualActivitiesConfigEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }

    async findByClientInformationRecordId(clientInformationRecordId: string): Promise<AnnualActivitiesConfigEntity[]> {
        return await this.find({
            where: { clientInformationRecordId },
            order: { createdAt: 'DESC' },
        });
    }

    async findByClientInformationRecordIdWithPagination(
        clientInformationRecordId: string,
        page: number = 1,
        limit: number = 10,
    ): Promise<{ data: AnnualActivitiesConfigEntity[]; total: number }> {
        const [data, total] = await this.findAndCount({
            where: { clientInformationRecordId },
            order: { createdAt: 'DESC' },
            skip: (page - 1) * limit,
            take: limit,
        });

        return { data, total };
    }
} 