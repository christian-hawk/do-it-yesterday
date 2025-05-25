import { Request } from 'express';
import { DeviceStatus } from '@qc/shared/enums';

export interface DeviceFindExistingPayload {
    userId: string;
    req: Request;
    deviceStatus?: DeviceStatus;
}
