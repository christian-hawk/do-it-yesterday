import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { RecallProcessConfigEntity } from '../entities/recall-process-config.entity';

@Injectable()
export class RecallProcessConfigRepository extends BaseRepository<RecallProcessConfigEntity> {
    protected entityAlias = 'recallProcessConfig';
    protected allowedIncludeKeys: ReadonlyArray<keyof RecallProcessConfigEntity> = [];

    constructor(
        @InjectRepository(RecallProcessConfigEntity)
        repository: Repository<RecallProcessConfigEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }

    async findByClientInformationRecordId(clientInformationRecordId: string): Promise<RecallProcessConfigEntity[]> {
        return await this.find({
            where: { clientInformationRecordId },
            relations: ['clientInformationRecord', 'recallProcessConfigSops', 'recallProcessConfigSops.sop'],
            order: { createdAt: 'DESC' },
        });
    }

    async findByClientInformationRecordIdWithPagination(
        clientInformationRecordId: string,
        page: number = 1,
        limit: number = 10,
    ): Promise<{ data: RecallProcessConfigEntity[]; total: number }> {
        const [data, total] = await this.findAndCount({
            where: { clientInformationRecordId },
            relations: ['clientInformationRecord', 'recallProcessConfigSops', 'recallProcessConfigSops.sop'],
            order: { createdAt: 'DESC' },
            skip: (page - 1) * limit,
            take: limit,
        });

        return { data, total };
    }
}
