import { ApiProperty } from '@nestjs/swagger';

export class NotificationStatsResponseDto {
    @ApiProperty({ example: 42, description: 'Total notifications' })
    total: number;

    @ApiProperty({ example: 5, description: 'Unread notifications' })
    unread: number;

    @ApiProperty({
        example: { SYSTEM_SECURITY: 10, PROJECT_LIFECYCLE: 15 },
        description: 'Count by category',
    })
    byCategory: Record<string, number>;

    @ApiProperty({
        example: { urgent: 2, high: 8, normal: 20, low: 12 },
        description: 'Count by priority',
    })
    byPriority: Record<string, number>;
}

