import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { LotEntity } from '../entities';

@Injectable()
export class LotsRepository extends BaseRepository<LotEntity> {
    protected entityAlias = 'lot';
    protected allowedIncludeKeys: ReadonlyArray<keyof LotEntity> = [];

    constructor(@InjectRepository(LotEntity) repository: Repository<LotEntity>) {
        super(repository.target, repository.manager, repository.queryRunner);
    }
}


