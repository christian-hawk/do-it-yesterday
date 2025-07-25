import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { DispositionProcessConfigEntity } from '../entities/disposition-process-config.entity';

@Injectable()
export class DispositionProcessConfigRepository extends BaseRepository<DispositionProcessConfigEntity> {
    protected entityAlias = 'dispositionProcessConfig';
    protected allowedIncludeKeys: ReadonlyArray<keyof DispositionProcessConfigEntity> = [];

    constructor(
        @InjectRepository(DispositionProcessConfigEntity)
        repository: Repository<DispositionProcessConfigEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }

    async findByClientInformationRecordId(
        clientInformationRecordId: string,
    ): Promise<DispositionProcessConfigEntity[]> {
        return await this.find({
            where: { clientInformationRecordId },
            order: { createdAt: 'DESC' },
        });
    }

    async findByClientInformationRecordIdWithPagination(
        clientInformationRecordId: string,
        page: number = 1,
        limit: number = 10,
    ): Promise<{ data: DispositionProcessConfigEntity[]; total: number }> {
        const [data, total] = await this.findAndCount({
            where: { clientInformationRecordId },
            relations: ['contacts', 'contacts.contact'],
            order: { createdAt: 'DESC' },
            skip: (page - 1) * limit,
            take: limit,
        });

        return { data, total };
    }
}
