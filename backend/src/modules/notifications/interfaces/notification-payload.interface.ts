import { NotificationType, NotificationCategory, NotificationPriority } from '../enums';

export interface NotificationPayload {
    userId: string;
    type: NotificationType;
    category: NotificationCategory;
    priority: NotificationPriority;
    title: string;
    message: string;
    metadata?: Record<string, any>;
    actionUrl?: string;
    relatedEntityId?: string;
    relatedEntityType?: string;
}

export interface SecurityEventPayload {
    severity: string;
    eventType: string;
    userId?: string;
    affectedUserId?: string;
    ipAddress?: string;
    userAgent?: string;
    location?: string;
    deviceInfo?: Record<string, any>;
    details?: Record<string, any>;
    cloudtrailEventId?: string;
    cloudwatchLogGroup?: string;
    requiresAction?: boolean;
}

export interface NotificationStats {
    total: number;
    unread: number;
    byCategory: Record<string, number>;
    byPriority: Record<string, number>;
}

