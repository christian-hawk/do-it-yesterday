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
     * Check if a user has access to a specific shipment based on their role and client access
     */
    async canUserAccessShipment(userId: string, shipmentId: string, userRole: string): Promise<boolean> {
        // System Admins have access to all shipments
        if (userRole === UserRole.SYSTEM_ADMIN) {
            return true;
        }

        // Non-admin users: check if the shipment's customer is in their client access list
        // The customer column is text and may contain either a CIR UUID or a client name string.
        const shipment = await this.findOne({ where: { id: shipmentId } as any });
        if (!shipment?.customer) return true; // No customer linked, allow access
        const rows = await this.manager.query(
            `SELECT 1 FROM user_client_access uca
             LEFT JOIN client_information_records cir ON cir.id = uca.client_information_record_id
             WHERE uca.user_id = $1
               AND (uca.client_information_record_id::text = $2 OR cir.client_name = $2)
             LIMIT 1`,
            [userId, shipment.customer],
        );
        return rows.length > 0;
    }

    /**
     * Get all shipment IDs that a user has access to based on their role and client access
     */
    async getAccessibleShipmentIds(userId: string, userRole: string): Promise<string[]> {
        // System Admins have access to all shipments
        if (userRole === UserRole.SYSTEM_ADMIN) {
            const allShipments = await this.find({ select: ['id'] as any });
            return allShipments.map((s) => s.id);
        }

        // Non-admin users: shipments whose customer is in their client access list
        // The customer column is text and may contain either a CIR UUID or a client name string,
        // so we match on both the CIR id and the client name.
        const rows = await this.manager.query(
            `SELECT DISTINCT s.id
             FROM shipments s
             WHERE s.deleted_at IS NULL
               AND (
                 s.customer IN (
                   SELECT uca.client_information_record_id::text
                   FROM user_client_access uca
                   WHERE uca.user_id = $1
                 )
                 OR s.customer IN (
                   SELECT cir.client_name
                   FROM client_information_records cir
                   JOIN user_client_access uca ON uca.client_information_record_id = cir.id
                   WHERE uca.user_id = $1
                     AND cir.deleted_at IS NULL
                 )
                 OR s.customer IS NULL
               )`,
            [userId],
        );
        return rows.map((r: any) => r.id);
    }

    /**
     * Find shipments that are accessible by a specific user based on their role and client access
     */
    async findAccessibleByUser(userId: string, userRole: string): Promise<ShipmentEntity[]> {
        // System Admins see all shipments
        if (userRole === UserRole.SYSTEM_ADMIN) {
            return this.find({ order: { createdAt: 'DESC' } as any });
        }

        // For all other roles, filter by accessible IDs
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
