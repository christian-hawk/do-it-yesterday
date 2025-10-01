import { AuditAction } from '../enums';

export class AuthFailedEvent {
    constructor(
        public readonly userId: string | null,
        public readonly email: string | null,
        public readonly failureType:
            | AuditAction.LOGIN_FAILED
            | AuditAction.MFA_FAILED
            | AuditAction.PASSWORD_RESET_FAILED
            | AuditAction.DEVICE_VERIFICATION_FAILED,
        public readonly reason: string,
        public readonly ipAddress: string | null,
        public readonly userAgent: string,
        public readonly attemptCount?: number,
        public readonly details?: Record<string, any>,
    ) {}
}
