import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsNotEmpty, IsObject, IsOptional, IsString, IsUUID } from 'class-validator';
import { SecurityEventType } from '../enums';

export class CreateSecurityEventDto {
    @ApiProperty({ enum: SecurityEventType, example: SecurityEventType.FAILED_LOGIN, description: 'Event type' })
    @IsNotEmpty()
    @IsEnum(SecurityEventType)
    eventType: SecurityEventType;

    @ApiProperty({ example: 'high', description: 'Event severity: critical, high, medium, low' })
    @IsNotEmpty()
    @IsString()
    severity: string;

    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'User ID', required: false })
    @IsOptional()
    @IsUUID()
    userId?: string;

    @ApiProperty({
        example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef',
        description: 'Affected user ID',
        required: false,
    })
    @IsOptional()
    @IsUUID()
    affectedUserId?: string;

    @ApiProperty({ example: '192.168.1.1', description: 'IP address', required: false })
    @IsOptional()
    @IsString()
    ipAddress?: string;

    @ApiProperty({ example: 'Mozilla/5.0...', description: 'User agent', required: false })
    @IsOptional()
    @IsString()
    userAgent?: string;

    @ApiProperty({ example: 'Toronto, Canada', description: 'Location', required: false })
    @IsOptional()
    @IsString()
    location?: string;

    @ApiProperty({ example: { browser: 'Chrome' }, description: 'Device info', required: false })
    @IsOptional()
    @IsObject()
    deviceInfo?: Record<string, any>;

    @ApiProperty({ example: { attemptCount: 3 }, description: 'Additional details', required: false })
    @IsOptional()
    @IsObject()
    details?: Record<string, any>;

    @ApiProperty({ example: true, description: 'Requires action', required: false })
    @IsOptional()
    @IsBoolean()
    requiresAction?: boolean;
}

