import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { ConfirmatoryTestingScheduleEntity } from '../entities';

@Injectable()
export class ConfirmatoryTestingScheduleRepository extends BaseRepository<ConfirmatoryTestingScheduleEntity> {
    protected entityAlias = 'confirmatory_testing_schedule';
    protected allowedIncludeKeys: ReadonlyArray<keyof ConfirmatoryTestingScheduleEntity> = [
        'productNumber',
        'productBrandName',
        'din',
        'npn',
        'fabricator',
        'size',
        'dosageForm',
        'qtyForFullTest',
        'isActive',
        'disabledReason',
        'createdBy',
        'lastUpdatedBy',
        'createdAt',
        'updatedAt',
    ];

    constructor(
        @InjectRepository(ConfirmatoryTestingScheduleEntity)
        repository: Repository<ConfirmatoryTestingScheduleEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }
}

