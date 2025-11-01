import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { NotificationSecurityEventEntity, ALLOWED_INCLUDE_KEYS } from '../entities/notification-security-event.entity';

@Injectable()
export class SecurityEventRepository extends BaseRepository<NotificationSecurityEventEntity> {
    protected entityAlias = 'securityEvent';
    protected allowedIncludeKeys = ALLOWED_INCLUDE_KEYS;

    constructor(
        @InjectRepository(NotificationSecurityEventEntity) repository: Repository<NotificationSecurityEventEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }

    /**
     * Get security events with pagination
     *
     * @param startDate - Start of time period (null for all time)
     * @param endDate - End of time period
     * @param skip - Number of records to skip
     * @param limit - Maximum number of records to return
     * @returns Promise with events and total count
     */
    async findWithPagination(
        startDate: Date | null,
        endDate: Date,
        skip: number,
        limit: number,
    ): Promise<{ events: NotificationSecurityEventEntity[]; total: number }> {
        const queryBuilder = this.createQueryBuilder('securityEvent')
            .leftJoinAndSelect('securityEvent.user', 'user')
            .leftJoinAndSelect('securityEvent.affectedUser', 'affectedUser')
            .leftJoinAndSelect('securityEvent.notification', 'notification');

        if (startDate) {
            queryBuilder.where('securityEvent.timestamp >= :startDate', { startDate });
        }

        queryBuilder
            .andWhere('securityEvent.timestamp <= :endDate', { endDate })
            .orderBy('securityEvent.timestamp', 'DESC')
            .skip(skip)
            .take(limit);

        const [events, total] = await queryBuilder.getManyAndCount();

        return { events, total };
    }

    /**
     * Get security events for a time period
     *
     * @param startDate - Start of time period
     * @param endDate - End of time period
     * @returns Promise<NotificationSecurityEventEntity[]> - Array of security events
     */
    async findByPeriod(startDate: Date, endDate: Date): Promise<NotificationSecurityEventEntity[]> {
        return this.createQueryBuilder('securityEvent')
            .where('securityEvent.timestamp >= :startDate', { startDate })
            .andWhere('securityEvent.timestamp <= :endDate', { endDate })
            .orderBy('securityEvent.timestamp', 'DESC')
            .getMany();
    }

    /**
     * Get security events requiring action
     *
     * @returns Promise<NotificationSecurityEventEntity[]> - Events requiring action
     */
    async findRequiringAction(): Promise<NotificationSecurityEventEntity[]> {
        return this.find({
            where: {
                requiresAction: true,
                actionTaken: null,
            } as any,
            order: {
                timestamp: 'DESC',
            },
        });
    }

    /**
     * Get security events by severity
     *
     * @param severity - Event severity (critical, high, medium, low)
     * @param limit - Maximum number of events to return
     * @returns Promise<NotificationSecurityEventEntity[]> - Array of security events
     */
    async findBySeverity(severity: string, limit: number = 50): Promise<NotificationSecurityEventEntity[]> {
        return this.find({
            where: {
                severity,
            } as any,
            order: {
                timestamp: 'DESC',
            },
            take: limit,
        });
    }
}

