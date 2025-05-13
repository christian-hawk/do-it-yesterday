import { DeviceStatus } from '@qc/shared/enums';
import { DeviceSignature } from '../../interfaces';

export interface DeviceFindExistingPayload {
    userId: string;
    deviceSignature: DeviceSignature;
    deviceStatus?: DeviceStatus;
}
