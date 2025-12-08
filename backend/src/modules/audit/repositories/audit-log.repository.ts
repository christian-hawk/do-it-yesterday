import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { AuditLogEntity } from '../entities/audit-log.entity';
import crypto from 'node:crypto';

const AUDIT_LOG_ALLOWED_INCLUDE_KEYS: ReadonlyArray<keyof AuditLogEntity> = ['actorUser', 'userAgent'];

@Injectable()
export class AuditLogRepository extends BaseRepository<AuditLogEntity> {
    protected entityAlias = 'auditLog';
    protected allowedIncludeKeys: ReadonlyArray<keyof AuditLogEntity> = AUDIT_LOG_ALLOWED_INCLUDE_KEYS;
    private eventHashColumnExists: boolean | null = null;

    constructor(
        @InjectRepository(AuditLogEntity)
        private readonly repository: Repository<AuditLogEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }

    /**
     * Creates an audit log entry. This is the only write operation allowed.
     * @param data - The audit log data to insert
     * @returns Promise that resolves to the created audit log entry
     */
    async createAuditLog(
        data: Omit<AuditLogEntity, 'id' | 'createdAt' | 'actorUser' | 'userAgent'>,
    ): Promise<AuditLogEntity> {
        // If DB has an event_hash NOT NULL column, include it during insert
        const hasEventHash = await this.checkEventHashColumn();

        if (!hasEventHash) {
            const auditLog = this.repository.create(data);
            return this.repository.save(auditLog);
        }

        const eventHash = this.computeEventHash(data);

        const result = await this.repository.query(
            `INSERT INTO audit_logs (
                actor_user_id,
                actor_type,
                subject_type,
                subject_id,
                action,
                outcome,
                ip_address,
                user_agent_id,
                request_id,
                correlation_id,
                details,
                event_hash
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
            RETURNING *`,
            [
                data.actorUserId ?? null,
                data.actorType,
                data.subjectType,
                data.subjectId,
                data.action,
                data.outcome,
                data.ipAddress ?? null,
                data.userAgentId ?? null,
                data.requestId ?? null,
                data.correlationId ?? null,
                data.details ?? null,
                eventHash,
            ],
        );

        return this.mapRowToEntity(result[0]);
    }

    private computeEventHash(data: Omit<AuditLogEntity, 'id' | 'createdAt' | 'actorUser' | 'userAgent'>): string {
        const payload = {
            actorUserId: data.actorUserId ?? null,
            actorType: data.actorType,
            subjectType: data.subjectType,
            subjectId: data.subjectId,
            action: data.action,
            outcome: data.outcome,
            details: data.details ?? null,
        };
        const json = JSON.stringify(payload);
        return crypto.createHash('sha256').update(json).digest('hex');
    }

    private async checkEventHashColumn(): Promise<boolean> {
        if (this.eventHashColumnExists !== null) {
            return this.eventHashColumnExists;
        }
        const rows = await this.repository.query(
            `SELECT 1 FROM information_schema.columns WHERE table_name = 'audit_logs' AND column_name = 'event_hash' LIMIT 1`,
        );
        this.eventHashColumnExists = rows.length > 0;
        return this.eventHashColumnExists;
    }

    private mapRowToEntity(row: any): AuditLogEntity {
        return {
            id: row.id,
            createdAt: row.created_at ? new Date(row.created_at) : (undefined as any),
            actorUserId: row.actor_user_id ?? null,
            actorType: row.actor_type,
            subjectType: row.subject_type,
            subjectId: row.subject_id,
            action: row.action,
            outcome: row.outcome,
            ipAddress: row.ip_address ?? null,
            userAgentId: row.user_agent_id ?? null,
            requestId: row.request_id ?? null,
            correlationId: row.correlation_id ?? null,
            details: row.details ?? null,
            // Relations are not loaded in this raw insert path
            actorUser: undefined as any,
            userAgent: undefined as any,
        } as AuditLogEntity;
    }

    /**
     * Finds audit logs by actor user ID with pagination.
     * @param actorUserId - The actor user ID to filter by
     * @param limit - Maximum number of results to return
     * @param offset - Number of results to skip
     * @returns Promise that resolves to an array of audit log entries
     */
    async findByActorUserId(actorUserId: string, limit: number = 50, offset: number = 0): Promise<AuditLogEntity[]> {
        return this.find({
            where: { actorUserId },
            order: { createdAt: 'DESC' },
            take: limit,
            skip: offset,
            relations: ['actorUser', 'userAgent'],
        });
    }

    /**
     * Finds audit logs by subject with pagination and returns total count.
     * @param subjectType - The type of subject to filter by
     * @param subjectId - The ID of the subject to filter by
     * @param limit - Maximum number of results to return
     * @param offset - Number of results to skip
     * @returns Promise that resolves to a tuple of [audit logs array, total count]
     */
    async findBySubject(
        subjectType: string,
        subjectId: string,
        limit: number = 50,
        offset: number = 0,
    ): Promise<[AuditLogEntity[], number]> {
        return this.findAndCount({
            where: { subjectType, subjectId },
            order: { createdAt: 'DESC' },
            take: limit,
            skip: offset,
            relations: ['actorUser', 'userAgent'],
        });
    }

    /**
     * Finds audit logs within a date range with pagination.
     * @param startDate - The start date for the range
     * @param endDate - The end date for the range
     * @param limit - Maximum number of results to return
     * @param offset - Number of results to skip
     * @returns Promise that resolves to an array of audit log entries
     */
    async findByDateRange(
        startDate: Date,
        endDate: Date,
        limit: number = 50,
        offset: number = 0,
    ): Promise<AuditLogEntity[]> {
        return this.createQueryBuilder(this.entityAlias)
            .leftJoinAndSelect(`${this.entityAlias}.actorUser`, 'actorUser')
            .leftJoinAndSelect(`${this.entityAlias}.userAgent`, 'userAgent')
            .where(`${this.entityAlias}.createdAt >= :startDate`, { startDate })
            .andWhere(`${this.entityAlias}.createdAt <= :endDate`, { endDate })
            .orderBy(`${this.entityAlias}.createdAt`, 'DESC')
            .take(limit)
            .skip(offset)
            .getMany();
    }

    /**
     * Finds all audit logs with pagination and returns total count.
     * @param limit - Maximum number of results to return
     * @param offset - Number of results to skip
     * @returns Promise that resolves to a tuple of [audit logs array, total count]
     */
    async findAllPaginated(limit: number = 100, offset: number = 0): Promise<[AuditLogEntity[], number]> {
        return this.findAndCount({
            order: { createdAt: 'DESC' },
            take: limit,
            skip: offset,
            relations: ['actorUser', 'userAgent'],
        });
    }
}
