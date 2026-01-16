import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { ProductPreservativeEntity } from '../entities';

@Injectable()
export class ProductPreservativesRepository extends BaseRepository<ProductPreservativeEntity> {
    protected entityAlias = 'productPreservatives';
    protected allowedIncludeKeys: ReadonlyArray<keyof ProductPreservativeEntity> = [];

    constructor(
        @InjectRepository(ProductPreservativeEntity)
        repository: Repository<ProductPreservativeEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }
}
