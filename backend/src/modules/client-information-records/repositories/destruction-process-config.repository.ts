import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { DestructionProcessConfigEntity } from '../entities/destruction-process-config.entity';

@Injectable()
export class DestructionProcessConfigRepository extends BaseRepository<DestructionProcessConfigEntity> {
    protected entityAlias = 'destructionProcessConfig';
    protected allowedIncludeKeys: ReadonlyArray<keyof DestructionProcessConfigEntity> = [];

    constructor(
        @InjectRepository(DestructionProcessConfigEntity)
        repository: Repository<DestructionProcessConfigEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }

    async findByClientInformationRecordId(
        clientInformationRecordId: string,
    ): Promise<DestructionProcessConfigEntity[]> {
        return await this.find({
            where: { clientInformationRecordId },
            order: { createdAt: 'DESC' },
        });
    }

    async findByClientInformationRecordIdWithPagination(
        clientInformationRecordId: string,
        page: number = 1,
        limit: number = 10,
    ): Promise<{ data: DestructionProcessConfigEntity[]; total: number }> {
        const [data, total] = await this.findAndCount({
            where: { clientInformationRecordId },
            order: { createdAt: 'DESC' },
            skip: (page - 1) * limit,
            take: limit,
        });

        return { data, total };
    }
}
