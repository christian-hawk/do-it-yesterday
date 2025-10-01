import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { AuditLogService } from '../services/audit-log.service';
import { UserAgentService } from '@qc/modules/auth';
import { UserCreatedEvent, UserActivatedEvent, AuthFailedEvent, AdminActionEvent } from '../events';
import { AuditAction, AuditActorType, AuditOutcome } from '../enums';

@Injectable()
export class AuditLogListener {
    private readonly logger = new Logger(AuditLogListener.name);

    constructor(
        private readonly auditLogService: AuditLogService,
        private readonly userAgentService: UserAgentService,
    ) {}

    /**
     * Resolves a user agent string to a user agent ID.
     * Returns null if no user agent is provided or if resolution fails.
     */
    private async resolveUserAgentId(userAgent?: string): Promise<string | null> {
        if (!userAgent) {
            return null;
        }
        const userAgentEntity = await this.userAgentService.findOrCreateUserAgent(userAgent);
        return userAgentEntity?.id || null;
    }

    @OnEvent('user.created')
    async handleUserCreated(event: UserCreatedEvent): Promise<void> {
        try {
            const userAgentId = await this.resolveUserAgentId(event.userAgent);

            await this.auditLogService.createAuditLog({
                actorUserId: event.createdBy || event.userId,
                actorType: event.createdBy ? AuditActorType.ADMIN : AuditActorType.USER,
                subjectType: 'user',
                subjectId: event.userId,
                action: AuditAction.ACCOUNT_CREATED,
                outcome: AuditOutcome.SUCCESS,
                ipAddress: event.ipAddress || null,
                userAgentId,
                requestId: null,
                correlationId: null,
                details: {
                    email: event.email,
                    organizationId: event.organizationId,
                },
            });
        } catch (error) {
            this.logger.error('Failed to log user created event', {
                error: error.message,
                userId: event.userId,
                email: event.email,
            });
        }
    }

    @OnEvent('user.activated')
    async handleUserActivated(event: UserActivatedEvent): Promise<void> {
        try {
            const userAgentId = await this.resolveUserAgentId(event.userAgent);

            await this.auditLogService.createAuditLog({
                actorUserId: event.activatedBy || event.userId,
                actorType: event.activationType === 'admin' ? AuditActorType.ADMIN : AuditActorType.USER,
                subjectType: 'user',
                subjectId: event.userId,
                action: AuditAction.ACCOUNT_ACTIVATED,
                outcome: AuditOutcome.SUCCESS,
                ipAddress: event.ipAddress || null,
                userAgentId,
                requestId: null,
                correlationId: null,
                details: {
                    activationType: event.activationType,
                },
            });
        } catch (error) {
            this.logger.error('Failed to log user activated event', {
                error: error.message,
                userId: event.userId,
                activationType: event.activationType,
            });
        }
    }

    @OnEvent('auth.failed')
    async handleAuthFailed(event: AuthFailedEvent): Promise<void> {
        try {
            const userAgentId = await this.resolveUserAgentId(event.userAgent);

            await this.auditLogService.createAuditLog({
                actorUserId: event.userId,
                actorType: event.userId ? AuditActorType.USER : AuditActorType.ANONYMOUS,
                subjectType: 'user',
                subjectId: event.userId ?? event.email ?? '',
                action: event.failureType,
                outcome: AuditOutcome.FAILURE,
                ipAddress: event.ipAddress,
                userAgentId,
                requestId: null,
                correlationId: null,
                details: {
                    ...event.details,
                    email: event.email,
                    reason: event.reason,
                    attemptCount: event.attemptCount,
                },
            });
        } catch (error) {
            this.logger.error('Failed to log auth failed event', {
                error: error.message,
                userId: event.userId,
                email: event.email,
                failureType: event.failureType,
            });
        }
    }

    @OnEvent('admin.action')
    async handleAdminAction(event: AdminActionEvent): Promise<void> {
        try {
            const userAgentId = await this.resolveUserAgentId(event.userAgent);

            await this.auditLogService.createAuditLog({
                actorUserId: event.adminUserId,
                actorType: AuditActorType.ADMIN,
                subjectType: event.subjectType,
                subjectId: event.subjectId,
                action: event.action,
                outcome: event.outcome,
                ipAddress: event.ipAddress || null,
                userAgentId,
                requestId: null,
                correlationId: null,
                details: {
                    ...event.details,
                    ticketId: event.ticketId,
                },
            });
        } catch (error) {
            this.logger.error('Failed to log admin action event', {
                error: error.message,
                adminUserId: event.adminUserId,
                action: event.action,
                subjectType: event.subjectType,
                subjectId: event.subjectId,
            });
        }
    }
}
