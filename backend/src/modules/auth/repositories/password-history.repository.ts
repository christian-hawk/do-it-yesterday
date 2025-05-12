import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { PasswordHistoryEntity } from '../entities/password-history.entity';

@Injectable()
export class PasswordHistoryRepository extends BaseRepository<PasswordHistoryEntity> {
    protected entityAlias = 'passwordHistory';
    protected allowedIncludeKeys: ReadonlyArray<keyof PasswordHistoryEntity> = [];

    constructor(@InjectRepository(PasswordHistoryEntity) repository: Repository<PasswordHistoryEntity>) {
        super(repository.target, repository.manager, repository.queryRunner);
    }
}
