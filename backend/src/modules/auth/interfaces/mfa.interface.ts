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
    createdAt: Date;
    updatedAt: Date;
}

export interface MfaSetupPayload {
    userId: string;
    type: MfaType;
    isInitial: boolean;
    isDefault?: boolean;
    identifier?: string;
}

export interface MfaVerifyPayload {
    mfaMethodId: string;
    code: string;
}

export interface MfaResetPayload {
    userId: string;
    reason: string;
}
