import {
    Controller,
    Get,
    Post,
    Patch,
    Delete,
    Body,
    Param,
    Query,
    ParseUUIDPipe,
    UseGuards,
    HttpCode,
    HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiBody, ApiResponse } from '@nestjs/swagger';
import { JWTAuthGuard } from '@qc/modules/auth/guards';
import { GetCurrentUser } from '@qc/modules/auth/decorators';
import { ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common/decorators';
import { NotificationService } from './services';
import {
    CreateNotificationDto,
    CreateSecurityEventDto,
    NotificationResponseDto,
    NotificationQueryDto,
    NotificationStatsResponseDto,
    NotificationPreferenceResponseDto,
    UpdatePreferencesDto,
    SearchNotificationsDto,
    SecurityEventResponseDto,
    GetSecurityEventsDto,
} from './dto';
import { NotificationCategory } from './enums';

@ApiTags('Notifications')
@Controller('notifications')
@UseGuards(JWTAuthGuard)
@ApiBearerAuth()
export class NotificationsController {
    constructor(private readonly notificationService: NotificationService) {}

    @Post()
    @ApiOperation({ summary: 'Create a new notification (Admin/System use)' })
    @ApiBody({ type: CreateNotificationDto })
    @ApiResourceResponse(NotificationResponseDto)
    @ApiResponse({
        status: 201,
        description: 'Notification created successfully',
        type: NotificationResponseDto,
    })
    async create(@Body() createDto: CreateNotificationDto): Promise<NotificationResponseDto> {
        return await this.notificationService.create(createDto);
    }

    @Post('security-event')
    @ApiOperation({ summary: 'Create a security event notification (Security monitoring)' })
    @ApiBody({
        schema: {
            type: 'object',
            properties: {
                notification: {
                    type: 'object',
                    description: 'Notification data',
                },
                securityEvent: {
                    type: 'object',
                    description: 'Security event data',
                },
            },
        },
    })
    @ApiResponse({
        status: 201,
        description: 'Security event notification created successfully',
        type: NotificationResponseDto,
    })
    async createSecurityEvent(
        @Body() data: { notification: CreateNotificationDto; securityEvent: CreateSecurityEventDto },
    ): Promise<NotificationResponseDto> {
        return await this.notificationService.createSecurityEvent(data.notification, data.securityEvent);
    }

    @Get()
    @ApiOperation({ summary: 'Get all notifications for the current user with pagination and filters' })
    @ApiPaginatedResponse(NotificationResponseDto)
    async findAll(@GetCurrentUser('id') userId: string, @Query() query: NotificationQueryDto) {
        return await this.notificationService.findAll(userId, query);
    }

    @Get('stats')
    @ApiOperation({ summary: 'Get notification statistics for the current user' })
    @ApiResourceResponse(NotificationStatsResponseDto)
    @ApiResponse({
        status: 200,
        description: 'Notification statistics retrieved successfully',
        type: NotificationStatsResponseDto,
    })
    async getStats(@GetCurrentUser('id') userId: string): Promise<NotificationStatsResponseDto> {
        return await this.notificationService.getStats(userId);
    }

    @Get('preferences')
    @ApiOperation({ summary: 'Get notification preferences for the current user' })
    @ApiResourceResponse(NotificationPreferenceResponseDto)
    @ApiResponse({
        status: 200,
        description: 'User notification preferences retrieved successfully',
        type: NotificationPreferenceResponseDto,
    })
    async getPreferences(@GetCurrentUser('id') userId: string): Promise<NotificationPreferenceResponseDto> {
        return await this.notificationService.getPreferences(userId);
    }

    @Patch('preferences')
    @ApiOperation({ summary: 'Update notification preferences for the current user' })
    @ApiBody({ type: UpdatePreferencesDto })
    @ApiResourceResponse(NotificationPreferenceResponseDto)
    @ApiResponse({
        status: 200,
        description: 'Preferences updated successfully',
        type: NotificationPreferenceResponseDto,
    })
    async updatePreferences(
        @GetCurrentUser('id') userId: string,
        @Body() updateDto: UpdatePreferencesDto,
    ): Promise<NotificationPreferenceResponseDto> {
        return await this.notificationService.updatePreferences(userId, updateDto);
    }

    @Post('search')
    @ApiOperation({ summary: 'Search notifications by text query' })
    @ApiBody({ type: SearchNotificationsDto })
    @ApiResponse({
        status: 200,
        description: 'Search results retrieved successfully',
        type: [NotificationResponseDto],
    })
    async searchNotifications(
        @GetCurrentUser('id') userId: string,
        @Body() searchDto: SearchNotificationsDto,
    ): Promise<NotificationResponseDto[]> {
        return await this.notificationService.searchNotifications(userId, searchDto.query);
    }

    @Get('security')
    @ApiOperation({ summary: 'Get security events with filtering and pagination (Admins only)' })
    @ApiResponse({
        status: 200,
        description: 'Security events retrieved successfully with pagination metadata',
        schema: {
            type: 'object',
            properties: {
                data: {
                    type: 'array',
                    items: { $ref: '#/components/schemas/SecurityEventResponseDto' }
                },
                meta: {
                    type: 'object',
                    properties: {
                        total: { type: 'number', example: 14 },
                        page: { type: 'number', example: 1 },
                        limit: { type: 'number', example: 20 },
                        totalPages: { type: 'number', example: 1 },
                        period: { type: 'string', example: '7d' }
                    }
                }
            }
        }
    })
    async getSecurityEvents(@Query() query: GetSecurityEventsDto): Promise<{
        data: any[];
        meta: {
            total: number;
            page: number;
            limit: number;
            totalPages: number;
            period: string;
        };
    }> {
        return await this.notificationService.getSecurityEventsWithPagination(query);
    }

    @Get('category/:category')
    @ApiOperation({ summary: 'Get notifications by category for the current user' })
    @ApiParam({ name: 'category', enum: NotificationCategory, description: 'Notification category' })
    @ApiResponse({
        status: 200,
        description: 'Notifications retrieved successfully',
        type: [NotificationResponseDto],
    })
    async findByCategory(
        @GetCurrentUser('id') userId: string,
        @Param('category') category: NotificationCategory,
    ): Promise<NotificationResponseDto[]> {
        return await this.notificationService.findByCategory(userId, category);
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get a specific notification by ID' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid', description: 'Notification ID' })
    @ApiResourceResponse(NotificationResponseDto)
    @ApiResponse({
        status: 200,
        description: 'Notification retrieved successfully',
        type: NotificationResponseDto,
    })
    @ApiResponse({
        status: 404,
        description: 'Notification not found',
    })
    async findOne(
        @Param('id', ParseUUIDPipe) id: string,
        @GetCurrentUser('id') userId: string,
    ): Promise<NotificationResponseDto> {
        return await this.notificationService.findOne(id, userId);
    }

    @Patch(':id/archive')
    @ApiOperation({ summary: 'Archive a notification' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid', description: 'Notification ID' })
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiResponse({
        status: 204,
        description: 'Notification archived successfully',
    })
    @ApiResponse({
        status: 404,
        description: 'Notification not found',
    })
    async archive(
        @Param('id', ParseUUIDPipe) id: string,
        @GetCurrentUser('id') userId: string,
    ): Promise<void> {
        await this.notificationService.archive(id, userId);
    }

    @Patch(':id/read')
    @ApiOperation({ summary: 'Mark a notification as read' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid', description: 'Notification ID' })
    @ApiResourceResponse(NotificationResponseDto)
    @ApiResponse({
        status: 200,
        description: 'Notification marked as read successfully',
        type: NotificationResponseDto,
    })
    @ApiResponse({
        status: 404,
        description: 'Notification not found',
    })
    async markAsRead(
        @Param('id', ParseUUIDPipe) id: string,
        @GetCurrentUser('id') userId: string,
    ): Promise<NotificationResponseDto> {
        return await this.notificationService.markAsRead(id, userId);
    }

    @Patch('archive-all')
    @ApiOperation({ summary: 'Archive all notifications for the current user' })
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiResponse({
        status: 204,
        description: 'All notifications archived successfully',
    })
    async archiveAll(@GetCurrentUser('id') userId: string): Promise<void> {
        await this.notificationService.archiveAll(userId);
    }

    @Patch('mark-all-read')
    @ApiOperation({ summary: 'Mark all notifications as read for the current user' })
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiResponse({
        status: 204,
        description: 'All notifications marked as read successfully',
    })
    async markAllAsRead(@GetCurrentUser('id') userId: string): Promise<void> {
        await this.notificationService.markAllAsRead(userId);
    }

    @Delete()
    @ApiOperation({ summary: 'Delete all notifications for the current user (optionally filtered by archived status)' })
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiResponse({
        status: 204,
        description: 'All notifications deleted successfully',
    })
    async removeAll(
        @GetCurrentUser('id') userId: string,
        @Query('isArchived') isArchived?: string,
    ): Promise<void> {
        const archivedFilter = isArchived === 'true' ? true : isArchived === 'false' ? false : undefined;
        await this.notificationService.removeAll(userId, archivedFilter);
    }

    @Delete(':id')
    @ApiOperation({ summary: 'Delete a notification' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid', description: 'Notification ID' })
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiResponse({
        status: 204,
        description: 'Notification deleted successfully',
    })
    @ApiResponse({
        status: 404,
        description: 'Notification not found',
    })
    async remove(@Param('id', ParseUUIDPipe) id: string, @GetCurrentUser('id') userId: string): Promise<void> {
        await this.notificationService.remove(id, userId);
    }
}

