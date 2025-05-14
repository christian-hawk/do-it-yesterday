import { Expose } from 'class-transformer';
import { DeviceStatus } from '../../enums/auth';

export class DeviceResponseDto {
    @Expose()
    id: string;

    @Expose()
    userAgentName: string;

    @Expose()
    browser: string;

    @Expose()
    os: string;

    @Expose()
    ipAddress: string;

    @Expose()
    status: DeviceStatus;

    @Expose()
    lastLoginAt: Date | null;

    @Expose()
    createdAt: Date;
}
