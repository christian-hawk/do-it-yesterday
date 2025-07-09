import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { ClientInformationRecordGeneralOverviewEntity } from '../entities';

@Injectable()
export class ClientInformationRecordGeneralOverviewRepository extends BaseRepository<ClientInformationRecordGeneralOverviewEntity> {
    protected entityAlias = 'clientInformationRecordGeneralOverview';
    protected allowedIncludeKeys: ReadonlyArray<keyof ClientInformationRecordGeneralOverviewEntity> = [
        'clientInformationRecord',
    ];

    constructor(
        @InjectRepository(ClientInformationRecordGeneralOverviewEntity)
        repository: Repository<ClientInformationRecordGeneralOverviewEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }
}
