import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { FinishedProductSpecificationDocumentEntity } from '../entities/finished-product-specification-document.entity';

@Injectable()
export class FinishedProductSpecificationDocumentsRepository extends BaseRepository<FinishedProductSpecificationDocumentEntity> {
    protected entityAlias = 'finished_product_specification_document';
    protected allowedIncludeKeys: ReadonlyArray<keyof FinishedProductSpecificationDocumentEntity> = [];

    constructor(
        @InjectRepository(FinishedProductSpecificationDocumentEntity)
        repository: Repository<FinishedProductSpecificationDocumentEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }
}
