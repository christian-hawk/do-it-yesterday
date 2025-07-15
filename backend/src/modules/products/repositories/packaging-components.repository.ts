import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { PackagingComponentsEntity } from '../entities';

@Injectable()
export class PackagingComponentsRepository extends BaseRepository<PackagingComponentsEntity> {
    protected entityAlias = 'packagingComponents';
    protected allowedIncludeKeys: ReadonlyArray<keyof PackagingComponentsEntity> = [];

    constructor(
        @InjectRepository(PackagingComponentsEntity)
        repository: Repository<PackagingComponentsEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }
} 