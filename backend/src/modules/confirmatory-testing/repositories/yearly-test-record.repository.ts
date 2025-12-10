import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { YearlyTestRecordEntity } from '../entities';

@Injectable()
export class YearlyTestRecordRepository extends BaseRepository<YearlyTestRecordEntity> {
    protected entityAlias = 'confirmatory_testing_yearly_test';
    protected allowedIncludeKeys: ReadonlyArray<keyof YearlyTestRecordEntity> = [
        'year',
        'lotNumber',
        'bulkLotNumber',
        'testingStatus',
        'testingCompleteDate',
        'notes',
        'createdAt',
        'updatedAt',
    ];

    constructor(@InjectRepository(YearlyTestRecordEntity) repository: Repository<YearlyTestRecordEntity>) {
        super(repository.target, repository.manager, repository.queryRunner);
    }
}

