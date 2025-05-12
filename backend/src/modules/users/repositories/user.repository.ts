import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { BaseRepository } from '@qc/core/base-repository';
import { UserEntity, ALLOWED_INCLUDE_KEYS } from '../entities/user.entity';

@Injectable()
export class UserRepository extends BaseRepository<UserEntity> {
    protected entityAlias = 'user';
    protected allowedIncludeKeys = ALLOWED_INCLUDE_KEYS;

    constructor(
        @InjectRepository(UserEntity)
        repository: Repository<UserEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }
}
