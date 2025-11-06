import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { ShipmentAssigneeEntity, ShipmentEntity } from '../entities';
import { UserEntity } from '@qc/modules/users';
import { UserRole } from '@qc/shared';

@Injectable()
export class ShipmentsRepository extends BaseRepository<ShipmentEntity> {
    protected entityAlias = 'shipment';
    protected allowedIncludeKeys: ReadonlyArray<keyof ShipmentEntity> = [];

    constructor(@InjectRepository(ShipmentEntity) repository: Repository<ShipmentEntity>) {
        super(repository.target, repository.manager, repository.queryRunner);
    }

    async addAssignees(shipmentId: string, assignees: Array<{ userId: string; role: string }>): Promise<void> {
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

    /**
     * Check if a user has access to a specific shipment based on their role and assignment
     */
    async canUserAccessShipment(userId: string, shipmentId: string, userRole: string): Promise<boolean> {
        // Admins and QC Officers have access to all shipments
        if (userRole === UserRole.SYSTEM_ADMIN || userRole === UserRole.QC_OFFICER) {
            return true;
        }

        // For other roles, check if they are assigned to this shipment
        const assignees = await this.getAssignees(shipmentId);
        return assignees.some((a) => a.userId === userId);
    }

    /**
     * Get all shipment IDs that a user has access to based on their role and assignments
     */
    async getAccessibleShipmentIds(userId: string, userRole: string): Promise<string[]> {
        // Admins and QC Officers have access to all shipments
        if (userRole === UserRole.SYSTEM_ADMIN || userRole === UserRole.QC_OFFICER) {
            const allShipments = await this.find({ select: ['id'] as any });
            return allShipments.map((s) => s.id);
        }

        // For other roles, get only assigned shipments
        const qb = this.manager
            .getRepository(ShipmentAssigneeEntity)
            .createQueryBuilder('a')
            .select('a.shipment_id')
            .where('a.user_id = :userId', { userId })
            .distinct(true);

        const rows = await qb.getRawMany();
        return rows.map((r) => r.shipment_id);
    }

    /**
     * Find shipments that are accessible by a specific user based on their role and assignments
     */
    async findAccessibleByUser(userId: string, userRole: string): Promise<ShipmentEntity[]> {
        // Admins and QC Officers see all shipments
        if (userRole === UserRole.SYSTEM_ADMIN || userRole === UserRole.QC_OFFICER) {
            return this.find({ order: { createdAt: 'DESC' } as any });
        }

        // For other roles, filter by assignment
        const accessibleIds = await this.getAccessibleShipmentIds(userId, userRole);

        if (accessibleIds.length === 0) {
            return [];
        }

        return this.find({
            where: { id: In(accessibleIds) } as any,
            order: { createdAt: 'DESC' } as any,
        });
    }
}
