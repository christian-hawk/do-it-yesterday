import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsEnum, IsObject, IsOptional, IsString, Matches, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { NotificationCategory, NotificationPriority } from '../enums';

class EmailPreferencesDto {
    @ApiProperty({ example: true, description: 'Enable email notifications' })
    @IsBoolean()
    enabled: boolean;

    @ApiProperty({
        example: ['urgent', 'high'],
        description: 'Priority levels that trigger email notifications',
        enum: NotificationPriority,
        isArray: true,
    })
    @IsArray()
    @IsEnum(NotificationPriority, { each: true })
    priorities: NotificationPriority[];
}

class SmsPreferencesDto {
    @ApiProperty({ example: false, description: 'Enable SMS notifications' })
    @IsBoolean()
    enabled: boolean;

    @ApiProperty({
        example: ['urgent'],
        description: 'Priority levels that trigger SMS notifications',
        enum: NotificationPriority,
        isArray: true,
    })
    @IsArray()
    @IsEnum(NotificationPriority, { each: true })
    priorities: NotificationPriority[];
}

class NotificationChannelsDto {
    @ApiProperty({ example: true, description: 'Enable in-app notifications' })
    @IsBoolean()
    inApp: boolean;

    @ApiProperty({
        example: { enabled: true, priorities: ['urgent', 'high'] },
        description: 'Email notification preferences with priority levels',
        type: EmailPreferencesDto,
    })
    @ValidateNested()
    @Type(() => EmailPreferencesDto)
    email: EmailPreferencesDto;

    @ApiProperty({
        example: { enabled: false, priorities: ['urgent'] },
        description: 'SMS notification preferences with priority levels',
        type: SmsPreferencesDto,
    })
    @ValidateNested()
    @Type(() => SmsPreferencesDto)
    sms: SmsPreferencesDto;
}

export class UpdatePreferencesDto {
    @ApiProperty({
        example: {
            inApp: true,
            email: { enabled: true, priorities: ['urgent', 'high'] },
            sms: { enabled: false, priorities: ['urgent'] },
        },
        description: 'Notification channels with priority-based configuration',
        required: false,
        type: NotificationChannelsDto,
    })
    @IsOptional()
    @ValidateNested()
    @Type(() => NotificationChannelsDto)
    channels?: NotificationChannelsDto;

    @ApiProperty({
        example: ['SYSTEM_SECURITY', 'PROJECT_LIFECYCLE'],
        description: 'Enabled notification categories',
        required: false,
    })
    @IsOptional()
    @IsArray()
    @IsEnum(NotificationCategory, { each: true })
    enabledCategories?: NotificationCategory[];

    @ApiProperty({ example: false, description: 'Enable quiet hours', required: false })
    @IsOptional()
    @IsBoolean()
    quietHoursEnabled?: boolean;

    @ApiProperty({ example: '22:00:00', description: 'Quiet hours start time (HH:MM:SS)', required: false })
    @IsOptional()
    @IsString()
    @Matches(/^([01]\d|2[0-3]):([0-5]\d):([0-5]\d)$/, { message: 'quietHoursStart must be in HH:MM:SS format' })
    quietHoursStart?: string;

    @ApiProperty({ example: '08:00:00', description: 'Quiet hours end time (HH:MM:SS)', required: false })
    @IsOptional()
    @IsString()
    @Matches(/^([01]\d|2[0-3]):([0-5]\d):([0-5]\d)$/, { message: 'quietHoursEnd must be in HH:MM:SS format' })
    quietHoursEnd?: string;

    @ApiProperty({ example: true, description: 'Enable desktop notifications', required: false })
    @IsOptional()
    @IsBoolean()
    desktopNotifications?: boolean;

    @ApiProperty({ example: true, description: 'Enable notification sounds', required: false })
    @IsOptional()
    @IsBoolean()
    soundEnabled?: boolean;

    @ApiProperty({ example: true, description: 'Group notifications by context', required: false })
    @IsOptional()
    @IsBoolean()
    groupByContext?: boolean;

    @ApiProperty({ example: true, description: 'Receive daily security digest', required: false })
    @IsOptional()
    @IsBoolean()
    securityDigestEnabled?: boolean;
}

