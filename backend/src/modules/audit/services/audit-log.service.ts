import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClsService } from 'nestjs-cls';
import { Request } from 'express';
import { AuditLogRepository } from '../repositories/audit-log.repository';
import { AuditLogEntity } from '../entities/audit-log.entity';
import { AuditAction, AuditActorType, AuditOutcome } from '../enums';
import { UserAgentService } from '@qc/modules/auth';

export interface CreateAuditLogData {
    actorUserId: string | null;
    actorType: AuditActorType;
    subjectType: string;
    subjectId: string;
    action: AuditAction;
    outcome: AuditOutcome;
    ipAddress: string | null;
    userAgentId: string | null;
    requestId: string | null;
    correlationId: string | null;
    details: Record<string, any> | null;
}

@Injectable()
export class AuditLogService {
    private readonly logger = new Logger(AuditLogService.name);

    constructor(
        private readonly auditLogRepository: AuditLogRepository,
        private readonly userAgentService: UserAgentService,
        private readonly configService: ConfigService,
        private readonly clsService: ClsService,
    ) {
    }

    /**
     * Creates an audit log entry with automatic context enrichment.
     * @param data - The base audit log data
     * @param req - Optional Express request object for context enrichment
     * @returns Promise that resolves to the created audit log entry
     */
    async createAuditLog(data: CreateAuditLogData, req?: Request): Promise<AuditLogEntity> {
        try {
            // Enrich with request context if available
            const enrichedData = await this.enrichWithContext(data, req);

            // Create the audit log entry
            const auditLogData: Omit<AuditLogEntity, 'id' | 'createdAt' | 'actorUser' | 'userAgent'> = {
                ...enrichedData,
            };

            const auditLog = await this.auditLogRepository.createAuditLog(auditLogData);

            // Log structured audit event for monitoring
            this.logStructuredAuditEvent(auditLog);

            return auditLog;
        } catch (error) {
            this.logger.error('Failed to create audit log', {
                error: error.message,
                data,
            });
            throw error;
        }
    }

    /**
     * Creates an audit log for user actions with automatic actor resolution.
     * @param userId - The user ID performing the action
     * @param subjectType - The type of subject being acted upon
     * @param subjectId - The ID of the subject being acted upon
     * @param action - The action being performed
     * @param outcome - The outcome of the action
     * @param details - Optional additional details
     * @param req - Optional Express request object
     * @returns Promise that resolves to the created audit log entry
     */
    async logUserAction(
        userId: string,
        subjectType: string,
        subjectId: string,
        action: AuditAction,
        outcome: AuditOutcome,
        details?: Record<string, any>,
        req?: Request,
    ): Promise<AuditLogEntity> {
        return this.createAuditLog(
            {
                actorUserId: userId || null,
                actorType: AuditActorType.USER,
                subjectType,
                subjectId,
                action,
                outcome,
                ipAddress: req?.ip || null,
                userAgentId: null,
                requestId: null,
                correlationId: null,
                details: details || null,
            },
            req,
        );
    }

    /**
     * Creates an audit log for admin actions.
     * @param adminUserId - The admin user ID performing the action
     * @param subjectType - The type of subject being acted upon
     * @param subjectId - The ID of the subject being acted upon
     * @param action - The action being performed
     * @param outcome - The outcome of the action
     * @param details - Optional additional details
     * @param req - Optional Express request object
     * @returns Promise that resolves to the created audit log entry
     */
    async logAdminAction(
        adminUserId: string,
        subjectType: string,
        subjectId: string,
        action: AuditAction,
        outcome: AuditOutcome,
        details?: Record<string, any>,
        req?: Request,
    ): Promise<AuditLogEntity> {
        return this.createAuditLog(
            {
                actorUserId: adminUserId || null,
                actorType: AuditActorType.ADMIN,
                subjectType,
                subjectId,
                action,
                outcome,
                ipAddress: req?.ip || null,
                userAgentId: null,
                requestId: null,
                correlationId: null,
                details: details || null,
            },
            req,
        );
    }

    /**
     * Creates an audit log for system actions.
     * @param subjectType - The type of subject being acted upon
     * @param subjectId - The ID of the subject being acted upon
     * @param action - The action being performed
     * @param outcome - The outcome of the action
     * @param details - Optional additional details
     * @returns Promise that resolves to the created audit log entry
     */
    async logSystemAction(
        subjectType: string,
        subjectId: string,
        action: AuditAction,
        outcome: AuditOutcome,
        details?: Record<string, any>,
    ): Promise<AuditLogEntity> {
        return this.createAuditLog({
            actorUserId: null,
            actorType: AuditActorType.SYSTEM,
            subjectType,
            subjectId,
            action,
            outcome,
            ipAddress: '127.0.0.1', // System actions originate from localhost
            userAgentId: null,
            requestId: null,
            correlationId: null,
            details: details || null,
        });
    }

    /**
     * Enriches audit log data with request context.
     */
    private async enrichWithContext(data: CreateAuditLogData, req?: Request): Promise<CreateAuditLogData> {
        const enriched = { ...data };

        // Extract IP address from request
        if (req && !enriched.ipAddress) {
            enriched.ipAddress = req.ip || null;
        }

        // Ensure ipAddress is set to undefined if not available
        if (!enriched.ipAddress) {
            enriched.ipAddress = null;
        }

        // Extract and resolve user agent
        if (req && !enriched.userAgentId) {
            const userAgent = req.headers['user-agent'] || 'Unknown';
            const userAgentEntity = await this.userAgentService.findOrCreateUserAgent(userAgent);
            enriched.userAgentId = userAgentEntity.id;
        }

        // Ensure userAgentId is set (null is acceptable)
        if (enriched.userAgentId === undefined) {
            enriched.userAgentId = null;
        }

        // Extract request and correlation IDs from CLS context
        if (enriched.requestId === undefined) {
            enriched.requestId = this.clsService.getId() || null;
        }

        if (enriched.correlationId === undefined) {
            enriched.correlationId = this.clsService.get('correlationId') || null;
        }

        // Ensure details is not undefined
        if (enriched.details === undefined) {
            enriched.details = null;
        }

        // Ensure actorUserId is not undefined
        if (enriched.actorUserId === undefined) {
            enriched.actorUserId = null;
        }

        return enriched;
    }

    /**
     * Logs a structured audit event for monitoring and alerting.
     */
    private logStructuredAuditEvent(auditLog: AuditLogEntity): void {
        const structuredLog = {
            type: 'audit_event',
            timestamp: auditLog.createdAt.toISOString(),
            audit_log_id: auditLog.id,
            actor_user_id: auditLog.actorUserId,
            actor_type: auditLog.actorType,
            subject_type: auditLog.subjectType,
            subject_id: auditLog.subjectId,
            action: auditLog.action,
            outcome: auditLog.outcome,
            ip_address: auditLog.ipAddress,
            request_id: auditLog.requestId,
            correlation_id: auditLog.correlationId,
            details: auditLog.details,
        };

        this.logger.log('Audit event logged', structuredLog);
    }
}
