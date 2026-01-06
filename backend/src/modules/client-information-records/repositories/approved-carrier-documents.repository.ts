import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { ApprovedCarrierDocumentEntity } from '../entities';

@Injectable()
export class ApprovedCarrierDocumentsRepository extends BaseRepository<ApprovedCarrierDocumentEntity> {
    protected entityAlias = 'approved_carrier_document';
    protected allowedIncludeKeys: ReadonlyArray<keyof ApprovedCarrierDocumentEntity> = [];

    constructor(@InjectRepository(ApprovedCarrierDocumentEntity) repository: Repository<ApprovedCarrierDocumentEntity>) {
        super(repository.target, repository.manager, repository.queryRunner);
    }
}
