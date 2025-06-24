import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { TempExcursionPostReleaseConfigEntity } from '../entities/temp-excursion-post-release-config.entity';

@Injectable()
export class TempExcursionPostReleaseConfigRepository extends BaseRepository<TempExcursionPostReleaseConfigEntity> {
    protected entityAlias = 'tempExcursionPostReleaseConfig';
    protected allowedIncludeKeys: ReadonlyArray<keyof TempExcursionPostReleaseConfigEntity> = [];

    constructor(
        @InjectRepository(TempExcursionPostReleaseConfigEntity)
        repository: Repository<TempExcursionPostReleaseConfigEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }

    async findByClientInformationRecordId(
        clientInformationRecordId: string,
    ): Promise<TempExcursionPostReleaseConfigEntity[]> {
        return await this.find({
            where: { clientInformationRecordId },
            order: { createdAt: 'DESC' },
        });
    }

    async findByClientInformationRecordIdWithPagination(
        clientInformationRecordId: string,
        page: number = 1,
        limit: number = 10,
    ): Promise<{ data: TempExcursionPostReleaseConfigEntity[]; total: number }> {
        const [data, total] = await this.findAndCount({
            where: { clientInformationRecordId },
            order: { createdAt: 'DESC' },
            skip: (page - 1) * limit,
            take: limit,
        });

        return { data, total };
    }
}
