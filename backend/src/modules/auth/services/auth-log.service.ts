import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Request } from 'express';
import { AuthLogRepository } from '../repositories/auth-log.repository';
import { AuthLogType } from '../enums/auth-log-type.enum';
import { UserAgentService } from './user-agent.service';
import { AuthFailedEvent } from '../../audit/events';
import { AuditAction } from '../../audit/enums';

@Injectable()
export class AuthLogService {
    constructor(
        private readonly authLogRepository: AuthLogRepository,
        private readonly userAgentService: UserAgentService,
        private readonly eventEmitter: EventEmitter2,
    ) {}

    /**
     * Logs a failed login attempt for security monitoring.
     *
     * @param userId - The user ID (null if user not found)
     * @param email - The email used in the login attempt
     * @param req - Express request object containing client information
     * @returns Promise that resolves when the log entry is created
     */
    async logFailedLogin(userId: string | null, email: string, req: Request): Promise<void> {
        await this.createAuthLog(userId, req, AuthLogType.INVALID_PASSWORD);

        // Emit audit event
        this.eventEmitter.emit(
            'auth.failed',
            new AuthFailedEvent(
                userId,
                email,
                AuditAction.LOGIN_FAILED,
                'Invalid password',
                req.ip ?? null,
                req.headers['user-agent'] || 'Unknown',
            ),
        );
    }

    /**
     * Logs an invalid MFA code attempt for security monitoring.
     *
     * @param userId - The user's unique identifier
     * @param email - The email of the user
     * @param req - Express request object containing client information
     * @returns Promise that resolves when the log entry is created
     */
    async logInvalidMfaCode(userId: string, req: Request): Promise<void> {
        await this.createAuthLog(userId, req, AuthLogType.INVALID_MFA_CODE);

        // Emit audit event
        this.eventEmitter.emit(
            'auth.failed',
            new AuthFailedEvent(
                userId,
                null,
                AuditAction.MFA_FAILED,
                'Invalid MFA code',
                req.ip ?? null,
                req.headers['user-agent'] || 'Unknown',
            ),
        );
    }

    /**
     * Logs an invalid device verification attempt for security monitoring.
     *
     * @param userId - The user's unique identifier
     * @param email - The email of the user
     * @param req - Express request object containing client information
     * @returns Promise that resolves when the log entry is created
     */
    async logInvalidDeviceVerification(userId: string, req: Request): Promise<void> {
        await this.createAuthLog(userId, req, AuthLogType.INVALID_DEVICE_VERIFICATION);

        // Emit audit event
        this.eventEmitter.emit(
            'auth.failed',
            new AuthFailedEvent(
                userId,
                null,
                AuditAction.DEVICE_VERIFICATION_FAILED,
                'Invalid device verification',
                req.ip ?? null,
                req.headers['user-agent'] || 'Unknown',
            ),
        );
    }

    /**
     * Logs a password migration failure for monitoring and alerting.
     *
     * @param userId - The user ID whose password migration failed
     * @param req - Express request object containing client information
     * @param error - The error that caused the migration to fail
     * @returns Promise that resolves when the log entry is created
     */
    async logPasswordMigrationFailure(userId: string, req: Request, error: Error): Promise<void> {
        await this.createAuthLog(userId, req, AuthLogType.PASSWORD_MIGRATION_FAILED, {
            error: {
                message: error.message,
                stack: error.stack,
                name: error.name,
            },
            migrationContext: {
                timestamp: new Date().toISOString(),
                userAgent: req.headers['user-agent'],
                ipAddress: req.ip,
            },
        });
    }

    /**
     * Creates an authentication log entry with device and request information.
     *
     * @param userId - The user ID (null if user not found)
     * @param req - Express request object containing client information
     * @param type - The type of authentication event being logged
     * @param details - Optional additional details to include in the log
     * @returns Promise that resolves when the log entry is created
     */
    private async createAuthLog(
        userId: string | null,
        req: Request,
        type: AuthLogType,
        details?: Record<string, any>,
    ): Promise<void> {
        const userAgent = req.headers['user-agent'] || 'Unknown';
        const ipAddress = req.ip ?? null;
        const deviceSignature = this.userAgentService.createDeviceSignature(req);
        const userAgentEntity = await this.userAgentService.findOrCreateUserAgent(userAgent);

        await this.authLogRepository.createAuthLog({
            userId,
            userAgentId: userAgentEntity.id,
            ipAddress: ipAddress ?? undefined,
            fingerprint: deviceSignature.identifierType === 'fingerprint' ? deviceSignature.value : null,
            type,
            details,
        });
    }
}
