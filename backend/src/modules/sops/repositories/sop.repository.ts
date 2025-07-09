import { Injectable } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { SopEntity } from '../entities';

@Injectable()
export class SopRepository extends Repository<SopEntity> {
    constructor(private dataSource: DataSource) {
        super(SopEntity, dataSource.createEntityManager());
    }

    async findByWarehouseDetailId(warehouseDetailId: string): Promise<SopEntity[]> {
        return this.find({
            where: { warehouseDetailId },
            order: { sopNumber: 'ASC' },
        });
    }

    async findBySopNumber(sopNumber: string): Promise<SopEntity | null> {
        return this.findOne({
            where: { sopNumber },
        });
    }

    async findByZenqmsId(zenqmsId: string): Promise<SopEntity | null> {
        return this.findOne({
            where: { zenqmsId },
        });
    }
}
