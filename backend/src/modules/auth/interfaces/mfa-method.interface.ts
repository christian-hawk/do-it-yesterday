import { MfaType, MfaStatus } from '../enums';

export interface MfaMethod {
    id: string;
    userId: string;
    type: MfaType;
    identifier: string;
    secret?: string;
    status: MfaStatus;
    lastVerifiedAt?: Date | null;
    failedAttempts: number;
    lockedUntil?: Date | null;
    otpGeneratedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
}
