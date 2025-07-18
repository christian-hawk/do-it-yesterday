import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { ChangeControlFormsEntity } from '../entities';

@Injectable()
export class ChangeControlFormsRepository extends BaseRepository<ChangeControlFormsEntity> {
    protected entityAlias = 'changeControlForms';
    protected allowedIncludeKeys: ReadonlyArray<keyof ChangeControlFormsEntity> = [];

    constructor(
        @InjectRepository(ChangeControlFormsEntity)
        repository: Repository<ChangeControlFormsEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }
}
