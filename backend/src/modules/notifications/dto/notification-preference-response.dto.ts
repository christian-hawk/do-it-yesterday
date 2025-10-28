import { ApiProperty } from '@nestjs/swagger';
import { NotificationCategory, NotificationPriority } from '../enums';

export class NotificationPreferenceResponseDto {
    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'Preference ID' })
    id: string;

    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'User ID' })
    userId: string;

    @ApiProperty({
        example: {
            inApp: true,
            email: { enabled: true, priorities: ['urgent', 'high'] },
            sms: { enabled: false, priorities: ['urgent'] },
        },
        description: 'Enabled channels with priority-based configuration',
    })
    channels: {
        inApp: boolean;
        email: {
            enabled: boolean;
            priorities: NotificationPriority[];
        };
        sms: {
            enabled: boolean;
            priorities: NotificationPriority[];
        };
    };

    @ApiProperty({ example: ['SYSTEM_SECURITY', 'PROJECT_LIFECYCLE'], description: 'Enabled categories' })
    enabledCategories: NotificationCategory[];

    @ApiProperty({ example: false, description: 'Quiet hours enabled' })
    quietHoursEnabled: boolean;

    @ApiProperty({ example: '22:00:00', description: 'Quiet hours start', nullable: true })
    quietHoursStart: string | null;

    @ApiProperty({ example: '08:00:00', description: 'Quiet hours end', nullable: true })
    quietHoursEnd: string | null;

    @ApiProperty({ example: true, description: 'Desktop notifications enabled' })
    desktopNotifications: boolean;

    @ApiProperty({ example: true, description: 'Sound enabled' })
    soundEnabled: boolean;

    @ApiProperty({ example: true, description: 'Group by context' })
    groupByContext: boolean;

    @ApiProperty({ example: true, description: 'Security digest enabled' })
    securityDigestEnabled: boolean;

    @ApiProperty({ description: 'Created at' })
    createdAt: Date;

    @ApiProperty({ description: 'Updated at' })
    updatedAt: Date;
}

