import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { DeviationsEntity } from '../entities';

@Injectable()
export class DeviationsRepository extends BaseRepository<DeviationsEntity> {
    protected entityAlias = 'product_deviations';
    protected allowedIncludeKeys: ReadonlyArray<keyof DeviationsEntity> = [];

    constructor(
        @InjectRepository(DeviationsEntity)
        repository: Repository<DeviationsEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }
}
