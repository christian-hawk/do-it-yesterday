import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { ShippingProcessConfigEntity } from '../entities';

@Injectable()
export class ShippingProcessConfigRepository extends BaseRepository<ShippingProcessConfigEntity> {
    protected entityAlias = 'shippingProcessConfig';
    protected allowedIncludeKeys: ReadonlyArray<keyof ShippingProcessConfigEntity> = [];

    constructor(
        @InjectRepository(ShippingProcessConfigEntity) repository: Repository<ShippingProcessConfigEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }

    async findByClientInformationRecordId(clientInformationRecordId: string): Promise<ShippingProcessConfigEntity[]> {
        return await this.find({
            where: { clientInformationRecordId },
            order: { createdAt: 'DESC' },
        });
    }

    async findByClientInformationRecordIdWithPagination(
        clientInformationRecordId: string,
        page: number = 1,
        limit: number = 10,
    ): Promise<{ data: ShippingProcessConfigEntity[]; total: number }> {
        const [data, total] = await this.findAndCount({
            where: { clientInformationRecordId },
            order: { createdAt: 'DESC' },
            skip: (page - 1) * limit,
            take: limit,
        });

        return { data, total };
    }
} 