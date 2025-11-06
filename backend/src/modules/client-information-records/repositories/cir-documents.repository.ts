import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { CirDocumentEntity } from '../entities/cir-document.entity';

@Injectable()
export class CirDocumentsRepository extends BaseRepository<CirDocumentEntity> {
    protected entityAlias = 'cir_document';
    protected allowedIncludeKeys: ReadonlyArray<keyof CirDocumentEntity> = [];

    constructor(@InjectRepository(CirDocumentEntity) repository: Repository<CirDocumentEntity>) {
        super(repository.target, repository.manager, repository.queryRunner);
    }
}

