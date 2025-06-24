import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { HcLotReleaseConfigEntity } from '../entities/hc-lot-release-config.entity';

@Injectable()
export class HcLotReleaseConfigRepository extends BaseRepository<HcLotReleaseConfigEntity> {
    protected entityAlias = 'hcLotReleaseConfig';
    protected allowedIncludeKeys: ReadonlyArray<keyof HcLotReleaseConfigEntity> = [];

    constructor(
        @InjectRepository(HcLotReleaseConfigEntity)
        repository: Repository<HcLotReleaseConfigEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }

    async findByClientInformationRecordId(clientInformationRecordId: string): Promise<HcLotReleaseConfigEntity[]> {
        return await this.find({
            where: { clientInformationRecordId },
            order: { createdAt: 'DESC' },
        });
    }

    async findByClientInformationRecordIdWithPagination(
        clientInformationRecordId: string,
        page: number = 1,
        limit: number = 10,
    ): Promise<{ data: HcLotReleaseConfigEntity[]; total: number }> {
        const [data, total] = await this.findAndCount({
            where: { clientInformationRecordId },
            order: { createdAt: 'DESC' },
            skip: (page - 1) * limit,
            take: limit,
        });

        return { data, total };
    }
}
