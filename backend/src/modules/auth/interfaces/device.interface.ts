import { DeviceStatus } from '../enums';

export interface Device {
    id: string;
    userId: string;
    name: string;
    fingerprint: string;
    ipAddress: string;
    status: DeviceStatus;
    verificationToken?: string | null;
    lastLoginAt?: Date | null;
    createdAt: Date;
    updatedAt: Date;
}

export interface DeviceDetectionPayload {
    userId: string;
    userAgent: string;
    ipAddress: string;
    fingerprint: string;
}

export interface DeviceVerifyPayload {
    token: string;
}
