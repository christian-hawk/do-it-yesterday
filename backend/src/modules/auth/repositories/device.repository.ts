import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { DeviceEntity, DEVICE_ALLOWED_INCLUDE_KEYS } from '../entities';

@Injectable()
export class DeviceRepository extends BaseRepository<DeviceEntity> {
    protected entityAlias = 'device';
    protected allowedIncludeKeys: ReadonlyArray<keyof DeviceEntity> = DEVICE_ALLOWED_INCLUDE_KEYS;

    constructor(@InjectRepository(DeviceEntity) repository: Repository<DeviceEntity>) {
        super(repository.target, repository.manager, repository.queryRunner);
    }
}
