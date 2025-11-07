import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { ProductSampleRequirementsEntity } from '../entities';

@Injectable()
export class ProductSampleRequirementsRepository extends BaseRepository<ProductSampleRequirementsEntity> {
    protected entityAlias = 'productSampleRequirements';
    protected allowedIncludeKeys: ReadonlyArray<keyof ProductSampleRequirementsEntity> = [];

    constructor(
        @InjectRepository(ProductSampleRequirementsEntity)
        repository: Repository<ProductSampleRequirementsEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }
}
