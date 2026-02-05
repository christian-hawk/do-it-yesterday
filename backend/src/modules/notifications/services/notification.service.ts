import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { NotificationRepository, NotificationPreferenceRepository, SecurityEventRepository } from '../repositories';
import { NotificationEntity, NotificationSecurityEventEntity } from '../entities';
import { CreateNotificationDto, NotificationQueryDto, CreateSecurityEventDto, GetSecurityEventsDto } from '../dto';
import { NotificationStats } from '../interfaces';
import { PaginatedResult } from '@qc/modules/common';
import { NotificationCategory, NotificationPriority } from '../enums';
import { SqsProducerService } from './sqs-producer.service';

@Injectable()
export class NotificationService {
    private readonly logger = new Logger(NotificationService.name);

    constructor(
        private readonly notificationRepository: NotificationRepository,
        private readonly preferenceRepository: NotificationPreferenceRepository,
        private readonly securityEventRepository: SecurityEventRepository,
        private readonly sqsProducer: SqsProducerService,
    ) {}

    /**
     * Creates a new notification for a user.
     * Validates the notification data, checks user preferences, and saves to database.
     * After creation, the notification will be published to SQS for delivery (handled by caller).
     *
     * @param data - Notification data including userId, type, category, priority, title, and message
     * @returns Promise containing the newly created notification entity
     * @throws {BadRequestException} When validation fails or user preferences block the notification
     */
    async create(data: CreateNotificationDto): Promise<NotificationEntity> {
        // Check user preferences to see if this notification should be created
        const preferences = await this.preferenceRepository.findOrCreateForUser(data.userId);

        // Check if category is enabled
        if (!preferences.enabledCategories.includes(data.category)) {
            this.logger.debug(`Notification blocked by user preferences: ${data.userId} - ${data.category}`);
            throw new BadRequestException(`User has disabled notifications for category: ${data.category}`);
        }

        // Create notification with TTL (90 days from now)
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + 90);

        const notification = this.notificationRepository.create({
            ...data,
            expiresAt,
            isRead: false,
            metadata: data.metadata || {},
        });

        const savedNotification = await this.notificationRepository.save(notification);

        this.logger.log(`Notification created: ${savedNotification.id} for user ${data.userId}`);

        // Publish to SQS for delivery
        await this.sqsProducer
            .publishNotification(savedNotification.id, data.userId, data.type, data.category, data.priority)
            .catch((error) => {
                this.logger.error(`Failed to publish notification to SQS: ${error.message}`, {
                    notificationId: savedNotification.id,
                });
                // Don't throw - notification is saved, just not queued for delivery yet
            });

        return savedNotification;
    }

    /**
     * Creates a security event notification with enhanced tracking.
     * This method creates both a notification and a related security event entry
     * for monitoring and audit purposes.
     *
     * @param notificationData - Base notification data
     * @param securityEventData - Security event specific data (severity, eventType, etc.)
     * @returns Promise containing the created notification with security event
     * @throws {BadRequestException} When validation fails
     */
    async createSecurityEvent(
        notificationData: CreateNotificationDto,
        securityEventData: CreateSecurityEventDto,
    ): Promise<NotificationEntity> {
        // Create the notification first
        const notification = await this.create(notificationData);

        // Create the security event
        const securityEvent = this.securityEventRepository.create({
            notificationId: notification.id,
            ...securityEventData,
            timestamp: new Date(),
        });

        await this.securityEventRepository.save(securityEvent);

        this.logger.log(`Security event created: ${securityEvent.id} - Type: ${securityEventData.eventType}`);

        return notification;
    }

    /**
     * Retrieves paginated notifications for a specific user with optional filtering.
     *
     * @param userId - The UUID of the user whose notifications to retrieve
     * @param query - Query parameters including pagination, filters by type/category/priority/read status
     * @returns Promise containing paginated notification results with metadata
     */
    async findAll(userId: string, query: NotificationQueryDto): Promise<PaginatedResult<NotificationEntity>> {
        const { page = 1, limit = 10, type, category, priority, isRead, isArchived } = query;
        const offset = (page - 1) * limit;

        const queryBuilder = this.notificationRepository.createQueryBuilder('notification');

        // Always filter by user
        queryBuilder.where('notification.user_id = :userId', { userId });

        // Archive filter: default to non-archived when not specified
        if (isArchived === 'true') {
            queryBuilder.andWhere('notification.is_archived = :isArchived', { isArchived: true });
        } else {
            queryBuilder.andWhere('notification.is_archived = :isArchived', { isArchived: false });
        }

        // Optional filters
        if (type) {
            queryBuilder.andWhere('notification.type = :type', { type });
        }

        if (category) {
            queryBuilder.andWhere('notification.category = :category', { category });
        }

        if (priority) {
            queryBuilder.andWhere('notification.priority = :priority', { priority });
        }

        if (isRead === 'true') {
            queryBuilder.andWhere('notification.is_read = :isRead', { isRead: true });
        } else if (isRead === 'false') {
            queryBuilder.andWhere('notification.is_read = :isRead', { isRead: false });
        }

        // Order by newest first
        queryBuilder.orderBy('notification.created_at', 'DESC');
        queryBuilder.skip(offset).take(limit);

        const [items, totalCount] = await queryBuilder.getManyAndCount();

        return {
            items,
            meta: {
                totalCount,
                totalPages: Math.ceil(totalCount / limit),
                currentPage: page,
                limit,
            },
        };
    }

    /**
     * Retrieves a single notification by ID.
     * Ensures the notification belongs to the requesting user for security.
     *
     * @param id - The unique identifier of the notification
     * @param userId - The UUID of the user requesting the notification (for security)
     * @returns Promise containing the notification entity
     * @throws {NotFoundException} When notification is not found or doesn't belong to user
     */
    async findOne(id: string, userId: string): Promise<NotificationEntity> {
        const notification = await this.notificationRepository.findOne({
            where: {
                id,
                userId,
            } as any,
        });

        if (!notification) {
            throw new NotFoundException(`Notification with ID "${id}" not found`);
        }

        return notification;
    }

    /**
     * Marks a notification as read.
     *
     * @param id - The unique identifier of the notification
     * @param userId - The UUID of the user (for security)
     * @returns Promise containing the updated notification entity
     * @throws {NotFoundException} When notification is not found or doesn't belong to user
     */
    async markAsRead(id: string, userId: string): Promise<NotificationEntity> {
        const notification = await this.findOne(id, userId);

        notification.isRead = true;
        notification.readAt = new Date();

        return await this.notificationRepository.save(notification);
    }

    /**
     * Marks all unread notifications as read for a user.
     *
     * @param userId - The UUID of the user
     * @returns Promise<void> that resolves when all notifications are marked as read
     */
    async markAllAsRead(userId: string): Promise<void> {
        await this.notificationRepository.markAllAsRead(userId);
        this.logger.log(`All notifications marked as read for user: ${userId}`);
    }

    /**
     * Deletes a notification.
     *
     * @param id - The unique identifier of the notification
     * @param userId - The UUID of the user (for security)
     * @returns Promise<void> that resolves when notification is deleted
     * @throws {NotFoundException} When notification is not found or doesn't belong to user
     */
    async remove(id: string, userId: string): Promise<void> {
        const notification = await this.findOne(id, userId);
        await this.notificationRepository.remove(notification);
        this.logger.log(`Notification deleted: ${id} by user ${userId}`);
    }

    /**
     * Archives a single notification.
     *
     * @param id - The unique identifier of the notification
     * @param userId - The UUID of the user (for security)
     * @returns Promise<void>
     * @throws {NotFoundException} When notification is not found or doesn't belong to user
     */
    async archive(id: string, userId: string): Promise<void> {
        await this.findOne(id, userId); // Verify ownership
        await this.notificationRepository.archiveByUser(id, userId);
        this.logger.log(`Notification archived: ${id} by user ${userId}`);
    }

    /**
     * Archives all notifications for a user.
     *
     * @param userId - The UUID of the user
     * @returns Promise<number> containing the count of archived notifications
     */
    async archiveAll(userId: string): Promise<number> {
        const archivedCount = await this.notificationRepository.archiveAllByUser(userId);
        this.logger.log(`All notifications archived for user: ${userId} (${archivedCount} archived)`);
        return archivedCount;
    }

    /**
     * Deletes all notifications for a user.
     *
     * @param userId - The UUID of the user
     * @returns Promise<number> containing the count of deleted notifications
     */
    async removeAll(userId: string, isArchived?: boolean): Promise<number> {
        const deletedCount = await this.notificationRepository.deleteAllByUser(userId, isArchived);
        this.logger.log(`Notifications deleted for user: ${userId} (${deletedCount} removed, isArchived filter: ${isArchived})`);
        return deletedCount;
    }

    /**
     * Retrieves notification statistics for a user.
     * Includes total count, unread count, and breakdowns by category and priority.
     *
     * @param userId - The UUID of the user
     * @returns Promise containing notification statistics
     */
    async getStats(userId: string): Promise<NotificationStats> {
        const notifications = await this.notificationRepository.find({
            where: { userId, isArchived: false } as any,
        });

        const unread = notifications.filter((n) => !n.isRead).length;

        const byCategory: Record<string, number> = {};
        const byPriority: Record<string, number> = {};

        notifications.forEach((n) => {
            byCategory[n.category] = (byCategory[n.category] || 0) + 1;
            byPriority[n.priority] = (byPriority[n.priority] || 0) + 1;
        });

        return {
            total: notifications.length,
            unread,
            byCategory,
            byPriority,
        };
    }

    /**
     * Gets the unread notification count for a user.
     *
     * @param userId - The UUID of the user
     * @returns Promise<number> containing the count of unread notifications
     */
    async getUnreadCount(userId: string): Promise<number> {
        return await this.notificationRepository.getUnreadCount(userId);
    }

    /**
     * Searches notifications by text query in title and message.
     *
     * @param userId - The UUID of the user
     * @param query - The search query string
     * @returns Promise containing array of matching notifications
     */
    async searchNotifications(userId: string, query: string): Promise<NotificationEntity[]> {
        return await this.notificationRepository.searchNotifications(userId, query);
    }

    /**
     * Retrieves notifications by category for a user.
     *
     * @param userId - The UUID of the user
     * @param category - The notification category to filter by
     * @returns Promise containing array of notifications in the specified category
     */
    async findByCategory(userId: string, category: NotificationCategory): Promise<NotificationEntity[]> {
        return await this.notificationRepository.findByCategory(userId, category);
    }

    /**
     * Retrieves user's notification preferences.
     * Creates default preferences if they don't exist.
     *
     * @param userId - The UUID of the user
     * @returns Promise containing the user's notification preferences
     */
    async getPreferences(userId: string): Promise<any> {
        return await this.preferenceRepository.findOrCreateForUser(userId);
    }

    /**
     * Updates user's notification preferences.
     *
     * @param userId - The UUID of the user
     * @param data - Partial preference data to update
     * @returns Promise containing the updated preferences
     * @throws {NotFoundException} When preferences are not found
     */
    async updatePreferences(userId: string, data: Partial<any>): Promise<any> {
        const preferences = await this.preferenceRepository.findOrCreateForUser(userId);
        Object.assign(preferences, data);
        return await this.preferenceRepository.save(preferences);
    }

    /**
     * Retrieves security events with pagination and filtering.
     * Calculates date range based on the specified time period and returns paginated results
     * with comprehensive metadata including user and notification details.
     *
     * @param query - Query parameters containing period filter (1d/7d/30d/all), page number, and items per page limit
     * @returns Promise containing paginated security events data with metadata (total count, page info, total pages)
     * @throws {BadRequestException} When query parameters are invalid or malformed
     */
    async getSecurityEventsWithPagination(query: GetSecurityEventsDto): Promise<{
        data: NotificationSecurityEventEntity[];
        meta: {
            total: number;
            page: number;
            limit: number;
            totalPages: number;
            period: string;
        };
    }> {
        const { period = '7d', page = 1, limit = 20 } = query;

        // Calculate date range based on period
        const endDate = new Date();
        let startDate: Date | null = null;

        switch (period) {
            case '1d':
                startDate = new Date(endDate.getTime() - 24 * 60 * 60 * 1000);
                break;
            case '7d':
                startDate = new Date(endDate.getTime() - 7 * 24 * 60 * 60 * 1000);
                break;
            case '30d':
                startDate = new Date(endDate.getTime() - 30 * 24 * 60 * 60 * 1000);
                break;
            case 'all':
                startDate = null; // No start date filter
                break;
            default:
                startDate = new Date(endDate.getTime() - 7 * 24 * 60 * 60 * 1000); // Default to 7 days
        }

        const skip = (page - 1) * limit;

        // Get paginated results
        const result = await this.securityEventRepository.findWithPagination(startDate, endDate, skip, limit);

        return {
            data: result.events,
            meta: {
                total: result.total,
                page,
                limit,
                totalPages: Math.ceil(result.total / limit),
                period,
            },
        };
    }

    /**
     * Retrieves security events for a time period.
     *
     * @param startDate - Start of the time period
     * @param endDate - End of the time period
     * @returns Promise containing array of security events
     */
    async getSecurityEvents(startDate: Date, endDate: Date): Promise<NotificationSecurityEventEntity[]> {
        return await this.securityEventRepository.findByPeriod(startDate, endDate);
    }

    /**
     * Retrieves security events by severity.
     *
     * @param severity - Event severity (critical, high, medium, low)
     * @param limit - Maximum number of events to return
     * @returns Promise containing array of security events
     */
    async getSecurityEventsBySeverity(severity: string, limit: number = 50): Promise<NotificationSecurityEventEntity[]> {
        return await this.securityEventRepository.findBySeverity(severity, limit);
    }

    /**
     * Cleans up expired notifications based on TTL.
     * Should be called by a cron job daily.
     *
     * @returns Promise<number> containing the count of deleted notifications
     */
    async cleanupExpiredNotifications(): Promise<number> {
        const deletedCount = await this.notificationRepository.deleteExpired();
        this.logger.log(`Cleaned up ${deletedCount} expired notifications`);
        return deletedCount;
    }
}

