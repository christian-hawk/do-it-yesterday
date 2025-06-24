import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { WarehouseProductManagementEntity } from '../entities/warehouse-product-management.entity';

@Injectable()
export class WarehouseProductManagementRepository extends BaseRepository<WarehouseProductManagementEntity> {
    protected entityAlias = 'warehouseProductManagement';
    protected allowedIncludeKeys: ReadonlyArray<keyof WarehouseProductManagementEntity> = [];

    constructor(
        @InjectRepository(WarehouseProductManagementEntity)
        repository: Repository<WarehouseProductManagementEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }

    async findByClientInformationRecordId(
        clientInformationRecordId: string,
    ): Promise<WarehouseProductManagementEntity[]> {
        return await this.find({
            relations: ['warehouse'],
            where: {
                warehouse: { clientInformationRecordId },
            },
            order: { createdAt: 'DESC' },
        });
    }

    async findByClientInformationRecordIdWithPagination(
        clientInformationRecordId: string,
        page: number = 1,
        limit: number = 10,
    ): Promise<{ data: WarehouseProductManagementEntity[]; total: number }> {
        const [data, total] = await this.findAndCount({
            relations: ['warehouse'],
            where: {
                warehouse: { clientInformationRecordId },
            },
            order: { createdAt: 'DESC' },
            skip: (page - 1) * limit,
            take: limit,
        });

        return { data, total };
    }
}
