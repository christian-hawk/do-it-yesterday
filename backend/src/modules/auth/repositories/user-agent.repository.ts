import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { UserAgentEntity } from '../entities/user-agent.entity';

@Injectable()
export class UserAgentRepository extends BaseRepository<UserAgentEntity> {
    protected entityAlias = 'userAgent';
    protected allowedIncludeKeys: ReadonlyArray<keyof UserAgentEntity> = [];

    constructor(@InjectRepository(UserAgentEntity) repository: Repository<UserAgentEntity>) {
        super(repository.target, repository.manager, repository.queryRunner);
    }
} 