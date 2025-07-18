import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { ProductTestingRequirementsEntity } from '../entities';

@Injectable()
export class ProductTestingRequirementsRepository extends BaseRepository<ProductTestingRequirementsEntity> {
    protected entityAlias = 'productTestingRequirements';
    protected allowedIncludeKeys: ReadonlyArray<keyof ProductTestingRequirementsEntity> = [];

    constructor(
        @InjectRepository(ProductTestingRequirementsEntity)
        repository: Repository<ProductTestingRequirementsEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }
}
