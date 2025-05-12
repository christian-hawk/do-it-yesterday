import { DeviceStatus } from '../../enums';
import { DeviceSignature } from '../../interfaces';

export interface DeviceFindExistingPayload {
    userId: string;
    deviceSignature: DeviceSignature;
    deviceStatus?: DeviceStatus;
}
