import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { SiteEntity } from '../entities';

@Injectable()
export class SiteRepository extends BaseRepository<SiteEntity> {
    protected entityAlias = 'site';
    protected allowedIncludeKeys: ReadonlyArray<keyof SiteEntity> = [];

    constructor(@InjectRepository(SiteEntity) repository: Repository<SiteEntity>) {
        super(repository.target, repository.manager, repository.queryRunner);
    }
}
