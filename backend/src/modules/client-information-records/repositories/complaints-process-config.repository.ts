import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { ComplaintsProcessConfigEntity } from '../entities';

@Injectable()
export class ComplaintsProcessConfigRepository extends BaseRepository<ComplaintsProcessConfigEntity> {
    protected entityAlias = 'complaintsProcessConfig';
    protected allowedIncludeKeys: ReadonlyArray<keyof ComplaintsProcessConfigEntity> = [];

    constructor(
        @InjectRepository(ComplaintsProcessConfigEntity) repository: Repository<ComplaintsProcessConfigEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }
} 