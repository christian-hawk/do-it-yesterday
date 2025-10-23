import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsEnum, IsObject, IsOptional, IsString, Matches } from 'class-validator';
import { NotificationCategory } from '../enums';

class NotificationChannelsDto {
    @ApiProperty({ example: true, description: 'Enable in-app notifications' })
    @IsBoolean()
    inApp: boolean;

    @ApiProperty({ example: true, description: 'Enable email notifications' })
    @IsBoolean()
    email: boolean;

    @ApiProperty({ example: false, description: 'Enable SMS notifications' })
    @IsBoolean()
    sms: boolean;
}

export class UpdatePreferencesDto {
    @ApiProperty({
        example: { inApp: true, email: true, sms: false },
        description: 'Notification channels',
        required: false,
    })
    @IsOptional()
    @IsObject()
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

