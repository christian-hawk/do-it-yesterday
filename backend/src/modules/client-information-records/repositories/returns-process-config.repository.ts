import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { ReturnsProcessConfigEntity } from '../entities/returns-process-config.entity';

@Injectable()
export class ReturnsProcessConfigRepository extends BaseRepository<ReturnsProcessConfigEntity> {
    protected entityAlias = 'returnsProcessConfig';
    protected allowedIncludeKeys: ReadonlyArray<keyof ReturnsProcessConfigEntity> = [];

    constructor(
        @InjectRepository(ReturnsProcessConfigEntity)
        repository: Repository<ReturnsProcessConfigEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }

    async findByClientInformationRecordId(clientInformationRecordId: string): Promise<ReturnsProcessConfigEntity[]> {
        return await this.find({
            where: { clientInformationRecordId },
            order: { createdAt: 'DESC' },
        });
    }

    async findByClientInformationRecordIdWithPagination(
        clientInformationRecordId: string,
        page: number = 1,
        limit: number = 10,
    ): Promise<{ data: ReturnsProcessConfigEntity[]; total: number }> {
        const [data, total] = await this.findAndCount({
            where: { clientInformationRecordId },
            order: { createdAt: 'DESC' },
            skip: (page - 1) * limit,
            take: limit,
        });

        return { data, total };
    }
} 