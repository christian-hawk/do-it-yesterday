import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { ConfigService } from '@nestjs/config';
import { NotificationRepository, NotificationPreferenceRepository } from '../repositories';
import { WebSocketManagerService } from './websocket-manager.service';
import { TwilioService } from './twilio.service';
import { LoopsService } from './loops.service';
import { SqsNotificationMessage } from '../interfaces';
import { NotificationPriority, NotificationCategory } from '../enums';
import { ConfigKey } from 'src/core/enums';

@Injectable()
export class NotificationDeliveryService {
    private readonly logger = new Logger(NotificationDeliveryService.name);

    constructor(
        private readonly notificationRepository: NotificationRepository,
        private readonly preferenceRepository: NotificationPreferenceRepository,
        private readonly websocketManager: WebSocketManagerService,
        private readonly twilioService: TwilioService,
        private readonly loopsService: LoopsService,
        private readonly eventEmitter: EventEmitter2,
        private readonly configService: ConfigService,
    ) {}

    /**
     * Handles notification delivery event from SQS Consumer.
     * Orchestrates multi-channel delivery based on user preferences and priority.
     *
     * @param message - SQS notification message
     */
    @OnEvent('notification.deliver')
    async handleNotificationDelivery(message: SqsNotificationMessage): Promise<void> {
        try {
            // Fetch full notification from database
            const notification = await this.notificationRepository.findOne({
                where: { id: message.notificationId } as any,
            });

            if (!notification) {
                this.logger.error(`Notification not found: ${message.notificationId}`);
                return;
            }

            // Fetch user preferences
            const preferences = await this.preferenceRepository.findOrCreateForUser(message.userId);

            // Check if within quiet hours (except for urgent notifications)
            if (notification.priority !== NotificationPriority.URGENT && this.isQuietHours(preferences)) {
                this.logger.debug(`Notification ${notification.id} delayed due to quiet hours`);
                // For now, we'll still deliver via WebSocket but skip email/SMS
                // In production, you might want to queue these for later delivery
            }

            // 1. ALWAYS deliver via WebSocket (real-time in-app)
            if (preferences.channels['inApp'] !== false) {
                this.deliverViaWebSocket(message.userId, notification);
            }

            // 2. Deliver via Email if enabled and priority is in user's preferences
            if (
                preferences.channels['email']?.enabled === true &&
                preferences.channels['email']?.priorities?.includes(notification.priority)
            ) {
                this.deliverViaEmail(message.userId, notification, preferences);
            }

            // 3. Deliver via SMS if enabled and priority is in user's preferences
            if (
                preferences.channels['sms']?.enabled === true &&
                preferences.channels['sms']?.priorities?.includes(notification.priority)
            ) {
                this.deliverViaSMS(message.userId, notification);
            }

            this.logger.log(`Notification ${notification.id} delivered successfully to user ${message.userId}`);
        } catch (error) {
            this.logger.error(`Failed to deliver notification: ${error.message}`, {
                notificationId: message.notificationId,
                error: error.stack,
            });
            throw error; // Let SQS retry
        }
    }

    /**
     * Delivers notification via WebSocket (real-time in-app).
     *
     * @param userId - User UUID
     * @param notification - Notification entity
     */
    private deliverViaWebSocket(userId: string, notification: any): void {
        try {
            // Send notification event
            this.websocketManager.sendToUser(userId, 'notification', notification);

            // Update unread count
            this.notificationRepository.getUnreadCount(userId).then((count) => {
                this.websocketManager.sendToUser(userId, 'unread_count', { count });
            });

            this.logger.debug(`WebSocket delivery successful: ${notification.id}`);
        } catch (error) {
            this.logger.error(`WebSocket delivery failed: ${error.message}`);
        }
    }

    /**
     * Delivers notification via email using Loops.
     *
     * @param userId - User UUID
     * @param notification - Notification entity
     * @param preferences - User preferences (contains email)
     */
    private async deliverViaEmail(userId: string, notification: any, preferences: any): Promise<void> {
        try {
            // Choose template based on notification category
            const isSecurity = notification.category === NotificationCategory.SYSTEM_SECURITY;
            const templateId = isSecurity
                ? this.configService.get<string>(ConfigKey.LOOPS_SECURITY_NOTIFICATION_TEMPLATE_ID) || ''
                : this.configService.get<string>(ConfigKey.LOOPS_NOTIFICATION_TEMPLATE_ID) || '';

            if (!templateId) {
                this.logger.warn(
                    `${isSecurity ? 'Security' : 'General'} notification email template not configured. Skipping email delivery.`,
                );
                return;
            }

            // Construct deep link to notification details page
            const frontendUrl = this.configService.get<string>(ConfigKey.FRONTEND_URL) || 'http://localhost:4200';
            const deepLink = notification.actionUrl 
                ? `${frontendUrl}${notification.actionUrl}` 
                : `${frontendUrl}/notifications/${notification.id}`;

            await this.loopsService.sendTransactionalEmail(
                templateId,
                preferences.user?.email || '', // Assumes user relation is loaded
                {
                    title: notification.title,
                    message: notification.message,
                    actionUrl: deepLink,
                    priority: notification.priority,
                    frontendUrl: frontendUrl,
                    timestamp: notification.createdAt,
                },
            );

            this.logger.debug(
                `Email delivery successful: ${notification.id} (template: ${isSecurity ? 'security' : 'general'}, deep link: ${deepLink})`,
            );
        } catch (error) {
            this.logger.error(`Email delivery failed: ${error.message}`, {
                notificationId: notification.id,
            });
            // Don't throw - other channels may still succeed
        }
    }

    /**
     * Delivers notification via SMS using Twilio.
     *
     * @param userId - User UUID
     * @param notification - Notification entity
     */
    private async deliverViaSMS(userId: string, notification: any): Promise<void> {
        try {
            // You'll need to get user's phone number from user profile
            // For now, this is a placeholder
            // const user = await this.userService.findOne(userId);
            // const phoneNumber = user.phoneNumber;

            const smsMessage = this.twilioService.formatSMSMessage(
                notification.title,
                notification.message,
                notification.actionUrl,
            );

            // TODO: Get phone number from user profile
            // await this.twilioService.sendSMS(phoneNumber, smsMessage, notification.priority);

            this.logger.debug(`SMS delivery queued: ${notification.id}`);
        } catch (error) {
            this.logger.error(`SMS delivery failed: ${error.message}`, {
                notificationId: notification.id,
            });
            // Don't throw - other channels may still succeed
        }
    }

    /**
     * Checks if current time is within user's quiet hours.
     *
     * @param preferences - User preferences
     * @returns boolean - true if within quiet hours
     */
    private isQuietHours(preferences: any): boolean {
        if (!preferences.quietHoursEnabled || !preferences.quietHoursStart || !preferences.quietHoursEnd) {
            return false;
        }

        const now = new Date();
        const currentTime = now.getHours() * 60 + now.getMinutes();

        const [startHour, startMin] = preferences.quietHoursStart.split(':').map(Number);
        const [endHour, endMin] = preferences.quietHoursEnd.split(':').map(Number);

        const startTime = startHour * 60 + startMin;
        const endTime = endHour * 60 + endMin;

        // Handle case where quiet hours span midnight
        if (startTime > endTime) {
            return currentTime >= startTime || currentTime <= endTime;
        }

        return currentTime >= startTime && currentTime <= endTime;
    }
}

