import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { ClientInformationRecordProductStorageEntity } from '../entities';

@Injectable()
export class ClientInformationRecordProductStorageRepository extends BaseRepository<ClientInformationRecordProductStorageEntity> {
    protected entityAlias = 'clientInformationRecordProductStorage';
    protected allowedIncludeKeys: ReadonlyArray<keyof ClientInformationRecordProductStorageEntity> = [
        'clientInformationRecord',
    ];

    constructor(
        @InjectRepository(ClientInformationRecordProductStorageEntity)
        repository: Repository<ClientInformationRecordProductStorageEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }
}
