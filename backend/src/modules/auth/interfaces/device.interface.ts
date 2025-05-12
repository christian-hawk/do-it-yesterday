import { Request } from 'express';
import { DeviceStatus } from '../enums';

export interface Device {
    id: string;
    userId: string;
    name: string;
    fingerprint: string;
    ipAddress: string;
    status: DeviceStatus;
    verificationCode?: string | null;
    lastLoginAt?: Date | null;
    createdAt: Date;
    updatedAt: Date;
}

export interface DeviceDetectionPayload {
    userId: string;
    userAgent: string;
    ipAddress: string;
    fingerprint?: string;
}

export interface DeviceVerifyPayload {
    code: string;
    token: string;
    userId: string;
    req: Request;
}

export interface DeviceSignature {
    identifierType: 'fingerprint' | 'userAgent' | 'ipAddress';
    value: string;
    normalizedUserAgent?: string;
}

export interface DeviceDetectionResult {
    deviceId: string;
    isNewDevice: boolean;
    verificationCode?: string | null;
}

export interface DeviceCreationResult {
    deviceId: string;
    verificationCode: string;
}
