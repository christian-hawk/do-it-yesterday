import { DeviceSignature } from '../../interfaces';

export interface DeviceCreatePayload {
    userId: string;
    userAgent: string;
    ipAddress: string;
    fingerprint: string;
    deviceSignature: DeviceSignature;
}
