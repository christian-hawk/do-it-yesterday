import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { BatchRecordsEntity } from '../entities';

@Injectable()
export class BatchRecordsRepository extends BaseRepository<BatchRecordsEntity> {
    protected entityAlias = 'batchRecords';
    protected allowedIncludeKeys: ReadonlyArray<keyof BatchRecordsEntity> = [];

    constructor(
        @InjectRepository(BatchRecordsEntity)
        repository: Repository<BatchRecordsEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }
}
