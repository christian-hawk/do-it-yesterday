import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { OrganizationEntity } from '../entities';

@Injectable()
export class OrganizationRepository extends BaseRepository<OrganizationEntity> {
    protected entityAlias = 'organization';
    protected allowedIncludeKeys: ReadonlyArray<keyof OrganizationEntity> = [];

    constructor(@InjectRepository(OrganizationEntity) repository: Repository<OrganizationEntity>) {
        super(repository.target, repository.manager, repository.queryRunner);
    }
}
