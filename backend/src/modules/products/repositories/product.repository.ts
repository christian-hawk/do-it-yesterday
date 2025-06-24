import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { ProductEntity } from '../entities';

@Injectable()
export class ProductRepository extends BaseRepository<ProductEntity> {
    protected entityAlias = 'product';
    protected allowedIncludeKeys: ReadonlyArray<keyof ProductEntity> = [];

    constructor(@InjectRepository(ProductEntity) repository: Repository<ProductEntity>) {
        super(repository.target, repository.manager, repository.queryRunner);
    }
}
