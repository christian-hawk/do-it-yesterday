import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsObject, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { NotificationPayload } from '../interfaces';
import { NotificationType, NotificationCategory, NotificationPriority } from '../enums';

export class CreateNotificationDto implements NotificationPayload {
    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'User ID who will receive the notification' })
    @IsNotEmpty()
    @IsUUID()
    userId: string;

    @ApiProperty({ enum: NotificationType, example: NotificationType.PROJECT_CREATED, description: 'Type of notification' })
    @IsNotEmpty()
    @IsEnum(NotificationType)
    type: NotificationType;

    @ApiProperty({
        enum: NotificationCategory,
        example: NotificationCategory.PROJECT_LIFECYCLE,
        description: 'Notification category',
    })
    @IsNotEmpty()
    @IsEnum(NotificationCategory)
    category: NotificationCategory;

    @ApiProperty({ enum: NotificationPriority, example: NotificationPriority.HIGH, description: 'Priority level' })
    @IsNotEmpty()
    @IsEnum(NotificationPriority)
    priority: NotificationPriority;

    @ApiProperty({ example: 'New Project Assigned', description: 'Notification title (max 255 characters)' })
    @IsNotEmpty()
    @IsString()
    @MaxLength(255)
    title: string;

    @ApiProperty({
        example: 'You have been assigned to project "Project X"',
        description: 'Notification message content',
    })
    @IsNotEmpty()
    @IsString()
    message: string;

    @ApiProperty({
        example: { projectId: '123', projectName: 'Project X' },
        description: 'Additional metadata in JSON format',
        required: false,
    })
    @IsOptional()
    @IsObject()
    metadata?: Record<string, any>;

    @ApiProperty({ example: '/projects/123', description: 'URL to navigate when notification is clicked', required: false })
    @IsOptional()
    @IsString()
    @MaxLength(500)
    actionUrl?: string;

    @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef', description: 'Related entity ID', required: false })
    @IsOptional()
    @IsUUID()
    relatedEntityId?: string;

    @ApiProperty({
        example: 'project',
        description: 'Related entity type (project, task, document, etc.)',
        required: false,
    })
    @IsOptional()
    @IsString()
    @MaxLength(100)
    relatedEntityType?: string;
}

