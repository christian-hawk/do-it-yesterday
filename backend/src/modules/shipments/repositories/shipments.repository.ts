import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { ShipmentAssigneeEntity, ShipmentEntity } from '../entities';
import { UserEntity } from '@qc/modules/users';

@Injectable()
export class ShipmentsRepository extends BaseRepository<ShipmentEntity> {
    protected entityAlias = 'shipment';
    protected allowedIncludeKeys: ReadonlyArray<keyof ShipmentEntity> = [];

    constructor(@InjectRepository(ShipmentEntity) repository: Repository<ShipmentEntity>) {
        super(repository.target, repository.manager, repository.queryRunner);
    }

    async addAssignees(
        shipmentId: string,
        assignees: Array<{ userId: string; role: string }>,
    ): Promise<void> {
        const repo = this.manager.getRepository(ShipmentAssigneeEntity);
        const rows = assignees.map((a) => repo.create({ shipmentId, userId: a.userId, role: a.role }));
        await repo.save(rows);
    }

    async removeAssignee(shipmentId: string, userId: string, role: string): Promise<void> {
        const repo = this.manager.getRepository(ShipmentAssigneeEntity);
        await repo.delete({ shipmentId, userId, role } as any);
    }

    async getAssignees(shipmentId: string): Promise<Array<{ userId: string; role: string; email?: string }>> {
        const qb = this.manager
            .getRepository(ShipmentAssigneeEntity)
            .createQueryBuilder('a')
            .leftJoin(UserEntity, 'u', 'u.id = a.user_id')
            .select(['a.user_id as userId', 'a.role as role', 'u.email as email'])
            .where('a.shipment_id = :shipmentId', { shipmentId });
        const rows = await qb.getRawMany();
        return rows.map((r) => ({ userId: r.userid || r.userId, role: r.role, email: r.email }));
    }
}


