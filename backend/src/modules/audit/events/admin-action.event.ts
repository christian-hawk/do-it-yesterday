import { AuditAction, AuditOutcome } from '../enums';

export class AdminActionEvent {
    constructor(
        public readonly adminUserId: string,
        public readonly action: AuditAction,
        public readonly subjectType: string,
        public readonly subjectId: string,
        public readonly outcome: AuditOutcome,
        public readonly details?: Record<string, any>,
        public readonly ipAddress?: string,
        public readonly userAgent?: string,
        public readonly ticketId?: string,
    ) {}
}
