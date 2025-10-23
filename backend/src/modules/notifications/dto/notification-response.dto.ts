import { ApiProperty } from '@nestjs/swagger';
import { NotificationType, NotificationCategory, NotificationPriority } from '../enums';

export class NotificationResponseDto {
    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'Notification ID' })
    id: string;

    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'User ID' })
    userId: string;

    @ApiProperty({ enum: NotificationType, example: NotificationType.PROJECT_CREATED, description: 'Notification type' })
    type: NotificationType;

    @ApiProperty({ enum: NotificationCategory, example: NotificationCategory.PROJECT_LIFECYCLE, description: 'Category' })
    category: NotificationCategory;

    @ApiProperty({ enum: NotificationPriority, example: NotificationPriority.HIGH, description: 'Priority' })
    priority: NotificationPriority;

    @ApiProperty({ example: 'New Project Assigned', description: 'Title' })
    title: string;

    @ApiProperty({ example: 'You have been assigned to project "Project X"', description: 'Message' })
    message: string;

    @ApiProperty({ example: { projectId: '123' }, description: 'Metadata' })
    metadata: Record<string, any>;

    @ApiProperty({ example: '/projects/123', description: 'Action URL', nullable: true })
    actionUrl: string | null;

    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'Related entity ID', nullable: true })
    relatedEntityId: string | null;

    @ApiProperty({ example: 'project', description: 'Related entity type', nullable: true })
    relatedEntityType: string | null;

    @ApiProperty({ example: false, description: 'Is read' })
    isRead: boolean;

    @ApiProperty({ description: 'Read at timestamp', nullable: true })
    readAt: Date | null;

    @ApiProperty({ description: 'Created at timestamp' })
    createdAt: Date;

    @ApiProperty({ description: 'Updated at timestamp' })
    updatedAt: Date;
}

