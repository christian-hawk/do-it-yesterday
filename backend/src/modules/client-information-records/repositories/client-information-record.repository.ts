import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { ClientInformationRecordEntity } from '../entities';

@Injectable()
export class ClientInformationRecordRepository extends BaseRepository<ClientInformationRecordEntity> {
    protected entityAlias = 'clientInformationRecord';
    protected allowedIncludeKeys: ReadonlyArray<keyof ClientInformationRecordEntity> = [];

    constructor(
        @InjectRepository(ClientInformationRecordEntity) repository: Repository<ClientInformationRecordEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }
}
