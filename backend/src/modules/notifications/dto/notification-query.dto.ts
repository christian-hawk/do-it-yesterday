import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';
import { NotificationType, NotificationCategory, NotificationPriority } from '../enums';

export class NotificationQueryDto {
    @ApiProperty({ example: 1, description: 'Page number', required: false, default: 1 })
    @IsOptional()
    @Type(() => Number)
    @Min(1)
    page?: number = 1;

    @ApiProperty({ example: 10, description: 'Items per page', required: false, default: 10 })
    @IsOptional()
    @Type(() => Number)
    @Min(1)
    @Max(100)
    limit?: number = 10;

    @ApiProperty({ enum: NotificationType, description: 'Filter by notification type', required: false })
    @IsOptional()
    @IsEnum(NotificationType)
    type?: NotificationType;

    @ApiProperty({ enum: NotificationCategory, description: 'Filter by category', required: false })
    @IsOptional()
    @IsEnum(NotificationCategory)
    category?: NotificationCategory;

    @ApiProperty({ enum: NotificationPriority, description: 'Filter by priority', required: false })
    @IsOptional()
    @IsEnum(NotificationPriority)
    priority?: NotificationPriority;

    @ApiProperty({ example: 'true', description: 'Filter by read status (true/false/all)', required: false })
    @IsOptional()
    @IsString()
    isRead?: string;

    @ApiProperty({ example: 'false', description: 'Filter by archived status (true/false)', required: false })
    @IsOptional()
    @IsString()
    isArchived?: string;
}

