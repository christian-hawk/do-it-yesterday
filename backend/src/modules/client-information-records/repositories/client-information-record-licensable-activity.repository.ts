import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { ClientInformationRecordLicensableActivityEntity } from '../entities';

@Injectable()
export class ClientInformationRecordLicensableActivityRepository extends BaseRepository<ClientInformationRecordLicensableActivityEntity> {
    protected entityAlias = 'clientInformationRecordLicensableActivity';
    protected allowedIncludeKeys: ReadonlyArray<keyof ClientInformationRecordLicensableActivityEntity> = [
        'clientInformationRecord',
    ];

    constructor(
        @InjectRepository(ClientInformationRecordLicensableActivityEntity)
        repository: Repository<ClientInformationRecordLicensableActivityEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }
}
