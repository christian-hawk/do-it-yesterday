import { Injectable } from '@nestjs/common';
import { Request } from 'express';
import { AuthLogRepository } from '../repositories/auth-log.repository';
import { AuthLogType } from '../enums/auth-log-type.enum';
import { UserAgentService } from './user-agent.service';

@Injectable()
export class AuthLogService {
    constructor(
        private readonly authLogRepository: AuthLogRepository,
        private readonly userAgentService: UserAgentService,
    ) {}

    async logFailedLogin(userId: string | null, req: Request): Promise<void> {
        await this.createAuthLog(userId, req, AuthLogType.INVALID_PASSWORD);
    }

    async logInvalidMfaCode(userId: string, req: Request): Promise<void> {
        await this.createAuthLog(userId, req, AuthLogType.INVALID_MFA_CODE);
    }

    async logInvalidDeviceVerification(userId: string, req: Request): Promise<void> {
        await this.createAuthLog(userId, req, AuthLogType.INVALID_DEVICE_VERIFICATION);
    }

    private async createAuthLog(
        userId: string | null,
        req: Request,
        type: AuthLogType,
        details?: Record<string, any>,
    ): Promise<void> {
        const userAgent = req.headers['user-agent'] || 'Unknown';
        const ipAddress = req.ip || '0.0.0.0';
        const deviceSignature = this.userAgentService.createDeviceSignature(req);
        const userAgentEntity = await this.userAgentService.findOrCreateUserAgent(userAgent);

        await this.authLogRepository.createAuthLog({
            userId,
            userAgentId: userAgentEntity.id,
            ipAddress,
            fingerprint: deviceSignature.identifierType === 'fingerprint' ? deviceSignature.value : null,
            type,
            details,
        });
    }
}
