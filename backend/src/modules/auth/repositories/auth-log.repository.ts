import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { v4 as uuid } from 'uuid';
import { BaseRepository } from '@qc/core/base-repository';
import { AuthLogEntity } from '../entities/auth-log.entity';

const AUTH_LOG_ALLOWED_INCLUDE_KEYS: ReadonlyArray<keyof AuthLogEntity> = [];

@Injectable()
export class AuthLogRepository extends BaseRepository<AuthLogEntity> {
    protected entityAlias = 'authLog';
    protected allowedIncludeKeys: ReadonlyArray<keyof AuthLogEntity> = AUTH_LOG_ALLOWED_INCLUDE_KEYS;

    constructor(
        @InjectRepository(AuthLogEntity)
        repository: Repository<AuthLogEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }

    async createAuthLog(data: Partial<AuthLogEntity>): Promise<AuthLogEntity> {
        const authLog = {
            id: uuid(),
            ...data,
        };
        return this.save(authLog);
    }
}
