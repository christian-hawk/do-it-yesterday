import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsDate, IsEnum, IsIP, IsNotEmpty, IsString, IsUUID } from 'class-validator';
import { DeviceStatus } from '../enums';

export class DeviceResponseDto {
    @Expose()
    @ApiProperty({
        example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef',
        description: 'Device ID',
    })
    @IsUUID()
    @IsNotEmpty()
    id: string;

    @Expose()
    @ApiProperty({
        example: 'Chrome on Windows 10',
        description: 'Device name',
    })
    @IsString()
    @IsNotEmpty()
    name: string;

    @Expose()
    @ApiProperty({
        example: '192.168.1.1',
        description: 'IP Address',
    })
    @IsIP()
    @IsNotEmpty()
    ipAddress: string;

    @Expose()
    @ApiProperty({
        enum: DeviceStatus,
        example: DeviceStatus.TRUSTED,
        description: 'Device status',
    })
    @IsEnum(DeviceStatus)
    @IsNotEmpty()
    status: DeviceStatus;

    @Expose()
    @ApiProperty({
        example: '2023-01-01T00:00:00Z',
        description: 'Last login time',
    })
    @IsDate()
    lastLoginAt: Date | null;

    @Expose()
    @ApiProperty({
        example: '2023-01-01T00:00:00Z',
        description: 'Created date',
    })
    @IsDate()
    createdAt: Date;
}
