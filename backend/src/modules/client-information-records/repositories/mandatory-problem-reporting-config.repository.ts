import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { MandatoryProblemReportingConfigEntity } from '../entities/mandatory-problem-reporting-config.entity';

@Injectable()
export class MandatoryProblemReportingConfigRepository extends BaseRepository<MandatoryProblemReportingConfigEntity> {
    protected entityAlias = 'mandatoryProblemReportingConfig';
    protected allowedIncludeKeys: ReadonlyArray<keyof MandatoryProblemReportingConfigEntity> = [];

    constructor(
        @InjectRepository(MandatoryProblemReportingConfigEntity)
        repository: Repository<MandatoryProblemReportingConfigEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }

    async findByClientInformationRecordId(
        clientInformationRecordId: string,
    ): Promise<MandatoryProblemReportingConfigEntity[]> {
        return await this.find({
            where: { clientInformationRecordId },
            order: { createdAt: 'DESC' },
        });
    }

    async findByClientInformationRecordIdWithPagination(
        clientInformationRecordId: string,
        page: number = 1,
        limit: number = 10,
    ): Promise<{ data: MandatoryProblemReportingConfigEntity[]; total: number }> {
        const [data, total] = await this.findAndCount({
            where: { clientInformationRecordId },
            order: { createdAt: 'DESC' },
            skip: (page - 1) * limit,
            take: limit,
        });

        return { data, total };
    }
}
