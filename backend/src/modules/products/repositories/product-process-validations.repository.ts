import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { ProductProcessValidationEntity } from '../entities/product-process-validation.entity';

@Injectable()
export class ProductProcessValidationsRepository extends BaseRepository<ProductProcessValidationEntity> {
    protected entityAlias = 'productProcessValidations';
    protected allowedIncludeKeys: ReadonlyArray<keyof ProductProcessValidationEntity> = [];

    constructor(
        @InjectRepository(ProductProcessValidationEntity)
        repository: Repository<ProductProcessValidationEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }
}
