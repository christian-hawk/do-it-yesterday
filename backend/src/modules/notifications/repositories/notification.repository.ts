import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { NotificationEntity, ALLOWED_INCLUDE_KEYS } from '../entities/notification.entity';

@Injectable()
export class NotificationRepository extends BaseRepository<NotificationEntity> {
    protected entityAlias = 'notification';
    protected allowedIncludeKeys = ALLOWED_INCLUDE_KEYS;

    constructor(@InjectRepository(NotificationEntity) repository: Repository<NotificationEntity>) {
        super(repository.target, repository.manager, repository.queryRunner);
    }

    /**
     * Get unread count for a specific user
     *
     * @param userId - User UUID
     * @returns Promise<number> - Count of unread notifications
     */
    async getUnreadCount(userId: string): Promise<number> {
        return this.count({
            where: {
                userId,
                isRead: false,
            } as any,
        });
    }

    /**
     * Get notifications by category for a user
     *
     * @param userId - User UUID
     * @param category - Notification category
     * @returns Promise<NotificationEntity[]> - Array of notifications
     */
    async findByCategory(userId: string, category: string): Promise<NotificationEntity[]> {
        return this.find({
            where: {
                userId,
                category,
            } as any,
            order: {
                createdAt: 'DESC',
            },
        });
    }

    /**
     * Mark multiple notifications as read
     *
     * @param notificationIds - Array of notification UUIDs
     * @param userId - User UUID (for security)
     * @returns Promise<void>
     */
    async markManyAsRead(notificationIds: string[], userId: string): Promise<void> {
        await this.createQueryBuilder('notification')
            .update()
            .set({ isRead: true, readAt: new Date() })
            .where('id IN (:...ids)', { ids: notificationIds })
            .andWhere('user_id = :userId', { userId })
            .execute();
    }

    /**
     * Mark all notifications as read for a user
     *
     * @param userId - User UUID
     * @returns Promise<void>
     */
    async markAllAsRead(userId: string): Promise<void> {
        await this.createQueryBuilder('notification')
            .update()
            .set({ isRead: true, readAt: new Date() })
            .where('user_id = :userId', { userId })
            .andWhere('is_read = :isRead', { isRead: false })
            .execute();
    }

    /**
     * Archive a single notification for a user
     *
     * @param notificationId - Notification UUID
     * @param userId - User UUID
     */
    async archiveByUser(notificationId: string, userId: string): Promise<void> {
        await this.createQueryBuilder('notification')
            .update()
            .set({ isArchived: true })
            .where('id = :notificationId', { notificationId })
            .andWhere('user_id = :userId', { userId })
            .execute();
    }

    /**
     * Archive all notifications for a user
     *
     * @param userId - User UUID
     * @returns Promise<number> - Number of archived notifications
     */
    async archiveAllByUser(userId: string): Promise<number> {
        const result = await this.createQueryBuilder('notification')
            .update()
            .set({ isArchived: true })
            .where('user_id = :userId', { userId })
            .andWhere('is_archived = :isArchived', { isArchived: false })
            .execute();

        return result.affected || 0;
    }

    /**
     * Delete all notifications for a user
     *
     * @param userId - User UUID
     * @returns Promise<number> - Number of deleted notifications
     */
    async deleteAllByUser(userId: string, isArchived?: boolean): Promise<number> {
        const qb = this.createQueryBuilder('notification')
            .delete()
            .where('user_id = :userId', { userId });

        if (isArchived !== undefined) {
            qb.andWhere('is_archived = :isArchived', { isArchived });
        }

        const result = await qb.execute();
        return result.affected || 0;
    }

    /**
     * Search notifications by text query
     *
     * @param userId - User UUID
     * @param query - Search query
     * @returns Promise<NotificationEntity[]> - Array of matching notifications
     */
    async searchNotifications(userId: string, query: string): Promise<NotificationEntity[]> {
        return this.createQueryBuilder('notification')
            .where('notification.user_id = :userId', { userId })
            .andWhere('(notification.title ILIKE :query OR notification.message ILIKE :query)', {
                query: `%${query}%`,
            })
            .orderBy('notification.created_at', 'DESC')
            .getMany();
    }

    /**
     * Delete expired notifications (TTL cleanup)
     *
     * @returns Promise<number> - Number of deleted notifications
     */
    async deleteExpired(): Promise<number> {
        const result = await this.createQueryBuilder('notification')
            .delete()
            .where('expires_at IS NOT NULL')
            .andWhere('expires_at < :now', { now: new Date() })
            .execute();

        return result.affected || 0;
    }
}

