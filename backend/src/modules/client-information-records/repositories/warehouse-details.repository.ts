import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { WarehouseDetailsEntity } from '../entities';

@Injectable()
export class WarehouseDetailsRepository extends BaseRepository<WarehouseDetailsEntity> {
    protected entityAlias = 'warehouseDetails';
    protected allowedIncludeKeys: ReadonlyArray<keyof WarehouseDetailsEntity> = [];

    constructor(
        @InjectRepository(WarehouseDetailsEntity) repository: Repository<WarehouseDetailsEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }
} 