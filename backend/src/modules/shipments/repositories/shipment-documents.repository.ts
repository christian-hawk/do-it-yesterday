import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { ShipmentDocumentEntity } from '../entities';

@Injectable()
export class ShipmentDocumentsRepository extends BaseRepository<ShipmentDocumentEntity> {
    protected entityAlias = 'shipment_document';
    protected allowedIncludeKeys: ReadonlyArray<keyof ShipmentDocumentEntity> = [];

    constructor(@InjectRepository(ShipmentDocumentEntity) repository: Repository<ShipmentDocumentEntity>) {
        super(repository.target, repository.manager, repository.queryRunner);
    }
}


