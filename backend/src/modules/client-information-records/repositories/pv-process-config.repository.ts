import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { PvProcessConfigEntity } from '../entities/pv-process-config.entity';

@Injectable()
export class PvProcessConfigRepository extends BaseRepository<PvProcessConfigEntity> {
    protected entityAlias = 'pvProcessConfig';
    protected allowedIncludeKeys: ReadonlyArray<keyof PvProcessConfigEntity> = [];

    constructor(
        @InjectRepository(PvProcessConfigEntity)
        repository: Repository<PvProcessConfigEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }

    async findByClientInformationRecordId(clientInformationRecordId: string): Promise<PvProcessConfigEntity[]> {
        return await this.find({
            where: { clientInformationRecordId },
            order: { createdAt: 'DESC' },
        });
    }

    async findByClientInformationRecordIdWithPagination(
        clientInformationRecordId: string,
        page: number = 1,
        limit: number = 10,
    ): Promise<{ data: PvProcessConfigEntity[]; total: number }> {
        const [data, total] = await this.findAndCount({
            where: { clientInformationRecordId },
            relations: ['clientInformationRecord', 'pvProcessConfigSops', 'pvProcessConfigSops.sop'],
            order: { createdAt: 'DESC' },
            skip: (page - 1) * limit,
            take: limit,
        });

        return { data, total };
    }
}
