import { Expose } from 'class-transformer';
import { IsDate, IsEnum, IsIP, IsNotEmpty, IsString, IsUUID } from 'class-validator';
import { DeviceStatus } from '../../enums/auth';

export class DeviceResponseDto {
    @Expose()
    @IsUUID()
    @IsNotEmpty()
    id: string;

    @Expose()
    @IsString()
    @IsNotEmpty()
    name: string;

    @Expose()
    @IsIP()
    @IsNotEmpty()
    ipAddress: string;

    @Expose()
    @IsEnum(DeviceStatus)
    @IsNotEmpty()
    status: DeviceStatus;

    @Expose()
    @IsDate()
    lastLoginAt: Date | null;

    @Expose()
    @IsDate()
    createdAt: Date;
}
