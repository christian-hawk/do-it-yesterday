export enum NotificationType {
    // Document related
    DOCUMENT_UPLOAD = 'DOCUMENT_UPLOAD',
    DOCUMENT_APPROVED = 'DOCUMENT_APPROVED',
    DOCUMENT_REJECTED = 'DOCUMENT_REJECTED',
    DOCUMENT_VERSION_UPDATE = 'DOCUMENT_VERSION_UPDATE',
    DOCUMENT_REVIEW_REQUEST = 'DOCUMENT_REVIEW_REQUEST',
    DOCUMENT_COMMENT = 'DOCUMENT_COMMENT',
    DOCUMENT_SHARED = 'DOCUMENT_SHARED',
    
    // Client/Consultant access related
    CLIENT_ACCESS_GRANTED = 'CLIENT_ACCESS_GRANTED',
    CONSULTANT_ASSIGNED = 'CONSULTANT_ASSIGNED',
    
    // Disposition related (for QCO)
    DISPOSITION_CREATED = 'DISPOSITION_CREATED',
    DISPOSITION_FINISHED = 'DISPOSITION_FINISHED',
    DISPOSITION_UPDATED = 'DISPOSITION_UPDATED',
    
    // Template related
    TEMPLATE_INGESTED = 'TEMPLATE_INGESTED',
    TEMPLATE_UPDATED = 'TEMPLATE_UPDATED',
    
    // Warehouse & Lab related
    WAREHOUSE_ALERT = 'WAREHOUSE_ALERT',
    LAB_ALERT = 'LAB_ALERT',
    
    // Batch & Product related
    BATCH_RELEASED = 'BATCH_RELEASED',
    BATCH_REJECTED = 'BATCH_REJECTED',
    PRODUCT_UPDATED = 'PRODUCT_UPDATED',
    
    // Deviation & Change Control
    DEVIATION_CREATED = 'DEVIATION_CREATED',
    DEVIATION_ALERT = 'DEVIATION_ALERT',
    CHANGE_CONTROL_CREATED = 'CHANGE_CONTROL_CREATED',
    QUALITY_EXCEPTION = 'QUALITY_EXCEPTION',
    
    // System Security
    DEVICE_AUTH_ALERT = 'DEVICE_AUTH_ALERT',
    LOGIN_ACTIVITY = 'LOGIN_ACTIVITY',
    PASSWORD_CHANGE = 'PASSWORD_CHANGE',
    PASSWORD_RESET = 'PASSWORD_RESET',
    FAILED_LOGIN_ATTEMPT = 'FAILED_LOGIN_ATTEMPT',
    PERMISSION_CHANGE = 'PERMISSION_CHANGE',
    ACCOUNT_LOCKOUT = 'ACCOUNT_LOCKOUT',
    USER_ROLE_MODIFIED = 'USER_ROLE_MODIFIED',
    SYSTEM_CONFIG_CHANGE = 'SYSTEM_CONFIG_CHANGE',
    SUSPICIOUS_ACTIVITY = 'SUSPICIOUS_ACTIVITY',
    
    // Project Lifecycle
    PROJECT_CREATED = 'PROJECT_CREATED',
    PROJECT_DRAFT_APPROVAL = 'PROJECT_DRAFT_APPROVAL',
    PROJECT_STATUS_CHANGE = 'PROJECT_STATUS_CHANGE',
    PROJECT_TIMELINE_UPDATE = 'PROJECT_TIMELINE_UPDATE',
    PROJECT_DEADLINE_WARNING = 'PROJECT_DEADLINE_WARNING',
    PROJECT_COMPLETED = 'PROJECT_COMPLETED',
    
    // Task Management
    TASK_ASSIGNED = 'TASK_ASSIGNED',
    TASK_REASSIGNED = 'TASK_REASSIGNED',
    TASK_PRIORITY_CHANGE = 'TASK_PRIORITY_CHANGE',
    TASK_DUE_DATE_CHANGE = 'TASK_DUE_DATE_CHANGE',
    TASK_STATUS_UPDATE = 'TASK_STATUS_UPDATE',
    TASK_COMPLETED = 'TASK_COMPLETED',
    TASK_COMMENT = 'TASK_COMMENT',
    
    // Sample Management
    SAMPLE_REQUEST = 'SAMPLE_REQUEST',
    SAMPLE_COLLECTION = 'SAMPLE_COLLECTION',
    LAB_TEST_STATUS = 'LAB_TEST_STATUS',
    TEST_RESULT_AVAILABLE = 'TEST_RESULT_AVAILABLE',
    OUT_OF_SPEC_ALERT = 'OUT_OF_SPEC_ALERT',
    SAMPLE_READY_FOR_INSPECTION = 'SAMPLE_READY_FOR_INSPECTION',
    
    // Collaboration
    MENTION = 'MENTION',
    DISCUSSION_THREAD_UPDATE = 'DISCUSSION_THREAD_UPDATE',
    COMMENT_REPLY = 'COMMENT_REPLY',
    COMMENT_REACTION = 'COMMENT_REACTION',
    TEAM_ASSIGNMENT = 'TEAM_ASSIGNMENT',
    
    // System notifications
    SYSTEM_ANNOUNCEMENT = 'SYSTEM_ANNOUNCEMENT',
}

export type NotificationPriority = 'low' | 'normal' | 'high' | 'urgent';

export enum NotificationCategory {
    SYSTEM_SECURITY = 'SYSTEM_SECURITY',
    PROJECT_LIFECYCLE = 'PROJECT_LIFECYCLE',
    TASK_MANAGEMENT = 'TASK_MANAGEMENT',
    DOCUMENT_WORKFLOW = 'DOCUMENT_WORKFLOW',
    SAMPLE_MANAGEMENT = 'SAMPLE_MANAGEMENT',
    DEVIATION_COMPLIANCE = 'DEVIATION_COMPLIANCE',
    COLLABORATION = 'COLLABORATION',
    SYSTEM = 'SYSTEM',
}

export interface Notification {
    id: string;
    userId: string;
    type: NotificationType;
    category: NotificationCategory;
    title: string;
    message: string;
    relatedEntityId?: string;
    relatedEntityType?: string;
    actionUrl?: string;
    isRead: boolean;
    readAt?: Date;
    priority: NotificationPriority;
    metadata?: Record<string, any>;
    createdAt: Date;
    updatedAt?: Date;
}

export interface NotificationStats {
    total: number;
    unread: number;
    byCategory: Record<NotificationCategory, number>;
    byPriority: Record<NotificationPriority, number>;
}

export interface NotificationPreferences {
    userId: string;
    channels: {
        inApp: boolean;
        email: boolean;
        sms: boolean;
    };
    enabledTypes: NotificationType[];
    enabledCategories: NotificationCategory[];
    quietHoursEnabled: boolean;
    quietHoursStart?: string; // HH:mm format
    quietHoursEnd?: string; // HH:mm format
    groupByContext: boolean;
    desktopNotifications: boolean;
    soundEnabled: boolean;
}

export interface SecurityEvent {
    id: string;
    type: string;
    severity: 'low' | 'medium' | 'high' | 'critical';
    userId?: string;
    userEmail?: string;
    ipAddress?: string;
    userAgent?: string;
    location?: string;
    description: string;
    details: Record<string, any>;
    timestamp: Date;
    relatedNotificationId?: string;
}





