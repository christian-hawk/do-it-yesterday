import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { MfaEntity, MFA_ALLOWED_INCLUDE_KEYS } from '../entities/mfa.entity';

@Injectable()
export class MfaRepository extends BaseRepository<MfaEntity> {
    protected entityAlias = 'mfa';
    protected allowedIncludeKeys: ReadonlyArray<keyof MfaEntity> = MFA_ALLOWED_INCLUDE_KEYS;

    constructor(@InjectRepository(MfaEntity) repository: Repository<MfaEntity>) {
        super(repository.target, repository.manager, repository.queryRunner);
    }
}
