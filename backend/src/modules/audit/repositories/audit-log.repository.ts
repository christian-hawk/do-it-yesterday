import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { AuditLogEntity } from '../entities/audit-log.entity';

const AUDIT_LOG_ALLOWED_INCLUDE_KEYS: ReadonlyArray<keyof AuditLogEntity> = ['actorUser', 'userAgent'];

@Injectable()
export class AuditLogRepository extends BaseRepository<AuditLogEntity> {
    protected entityAlias = 'auditLog';
    protected allowedIncludeKeys: ReadonlyArray<keyof AuditLogEntity> = AUDIT_LOG_ALLOWED_INCLUDE_KEYS;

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
        const auditLog = this.repository.create(data);
        return this.repository.save(auditLog);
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
     * Finds audit logs by subject with pagination.
     * @param subjectType - The type of subject to filter by
     * @param subjectId - The ID of the subject to filter by
     * @param limit - Maximum number of results to return
     * @param offset - Number of results to skip
     * @returns Promise that resolves to an array of audit log entries
     */
    async findBySubject(
        subjectType: string,
        subjectId: string,
        limit: number = 50,
        offset: number = 0,
    ): Promise<AuditLogEntity[]> {
        return this.find({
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
}
