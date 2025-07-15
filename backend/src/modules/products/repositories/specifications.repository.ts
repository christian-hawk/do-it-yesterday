import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { SpecificationsEntity } from '../entities';

@Injectable()
export class SpecificationsRepository extends BaseRepository<SpecificationsEntity> {
    protected entityAlias = 'specifications';
    protected allowedIncludeKeys: ReadonlyArray<keyof SpecificationsEntity> = [];

    constructor(
        @InjectRepository(SpecificationsEntity)
        repository: Repository<SpecificationsEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }
} 