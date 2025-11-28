import { ApiProperty } from '@nestjs/swagger';
import { SecurityEventType } from '../enums';

export class SecurityEventResponseDto {
    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'Event ID' })
    id: string;

    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'Notification ID' })
    notificationId: string;

    @ApiProperty({ example: 'high', description: 'Event severity' })
    severity: string;

    @ApiProperty({ enum: SecurityEventType, example: SecurityEventType.FAILED_LOGIN, description: 'Event type' })
    eventType: SecurityEventType;

    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'User ID', nullable: true })
    userId: string | null;

    @ApiProperty({ example: '192.168.1.1', description: 'IP address', nullable: true })
    ipAddress: string | null;

    @ApiProperty({ example: 'Toronto, Canada', description: 'Location', nullable: true })
    location: string | null;

    @ApiProperty({ example: { browser: 'Chrome', os: 'Windows' }, description: 'Device information' })
    deviceInfo: Record<string, any>;

    @ApiProperty({ example: { attemptCount: 3 }, description: 'Event details' })
    details: Record<string, any>;

    @ApiProperty({ description: 'Event timestamp' })
    timestamp: Date;

    @ApiProperty({ description: 'Created at' })
    createdAt: Date;
}

