import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { MpdDocumentEntity } from '../entities/mpd-document.entity';

@Injectable()
export class MpdDocumentsRepository extends BaseRepository<MpdDocumentEntity> {
    protected entityAlias = 'mpd_document';
    protected allowedIncludeKeys: ReadonlyArray<keyof MpdDocumentEntity> = [];

    constructor(@InjectRepository(MpdDocumentEntity) repository: Repository<MpdDocumentEntity>) {
        super(repository.target, repository.manager, repository.queryRunner);
    }
}

