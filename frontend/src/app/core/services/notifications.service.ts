import { Injectable, signal, computed } from '@angular/core';
import { Observable, BehaviorSubject, of, delay } from 'rxjs';
import {
    Notification,
    NotificationStats,
    NotificationType,
    NotificationPriority,
    NotificationCategory,
    NotificationPreferences,
    SecurityEvent,
} from '@/app/shared/interfaces/notification.interface';

@Injectable({ providedIn: 'root' })
export class NotificationsService {
    // TODO: Replace with actual API calls when backend endpoints are ready
    // Mock data for demonstration
    private mockNotifications: Notification[] = [
        {
            id: '1',
            userId: 'current-user-id',
            type: NotificationType.DOCUMENT_UPLOAD,
            category: NotificationCategory.DOCUMENT_WORKFLOW,
            title: 'New Document Uploaded',
            message: 'A new COA document has been uploaded to Jazz Pharmaceuticals Warehouse',
            relatedEntityId: 'doc-123',
            relatedEntityType: 'document',
            actionUrl: '/clients/jazz-pharma/documents/doc-123',
            isRead: false,
            priority: 'high',
            createdAt: new Date(Date.now() - 1000 * 60 * 5), // 5 minutes ago
            updatedAt: new Date(Date.now() - 1000 * 60 * 5),
        },
        {
            id: '2',
            userId: 'current-user-id',
            type: NotificationType.CONSULTANT_ASSIGNED,
            category: NotificationCategory.SYSTEM,
            title: 'Consultant Access Granted',
            message: 'You have been granted access to review dispositions for Acme Pharmaceuticals',
            relatedEntityId: 'client-456',
            relatedEntityType: 'client',
            actionUrl: '/clients/acme-pharma',
            isRead: false,
            priority: 'normal',
            createdAt: new Date(Date.now() - 1000 * 60 * 30), // 30 minutes ago
            updatedAt: new Date(Date.now() - 1000 * 60 * 30),
        },
        {
            id: '3',
            userId: 'current-user-id',
            type: NotificationType.DISPOSITION_CREATED,
            category: NotificationCategory.DEVIATION_COMPLIANCE,
            title: 'New Disposition Created',
            message: 'QCO has created a new disposition for Batch #BT-2024-001 requiring your review',
            relatedEntityId: 'disp-789',
            relatedEntityType: 'disposition',
            actionUrl: '/clients/jazz-pharma/dispositions/disp-789',
            isRead: false,
            priority: 'urgent',
            createdAt: new Date(Date.now() - 1000 * 60 * 60), // 1 hour ago
            updatedAt: new Date(Date.now() - 1000 * 60 * 60),
        },
        {
            id: '4',
            userId: 'current-user-id',
            type: NotificationType.FAILED_LOGIN_ATTEMPT,
            category: NotificationCategory.SYSTEM_SECURITY,
            title: 'Failed Login Attempt',
            message: 'Multiple failed login attempts detected from IP 192.168.1.100',
            isRead: false,
            priority: 'urgent',
            metadata: {
                ipAddress: '192.168.1.100',
                attemptCount: 5,
                location: 'Unknown',
            },
            createdAt: new Date(Date.now() - 1000 * 60 * 45), // 45 minutes ago
            updatedAt: new Date(Date.now() - 1000 * 60 * 45),
        },
        {
            id: '5',
            userId: 'current-user-id',
            type: NotificationType.PROJECT_DEADLINE_WARNING,
            category: NotificationCategory.PROJECT_LIFECYCLE,
            title: 'Project Deadline Approaching',
            message: 'Project "Q3 Quality Review" is due in 24 hours',
            relatedEntityId: 'proj-123',
            relatedEntityType: 'project',
            actionUrl: '/projects/proj-123',
            isRead: false,
            priority: 'high',
            createdAt: new Date(Date.now() - 1000 * 60 * 120), // 2 hours ago
            updatedAt: new Date(Date.now() - 1000 * 60 * 120),
        },
        {
            id: '6',
            userId: 'current-user-id',
            type: NotificationType.TASK_ASSIGNED,
            category: NotificationCategory.TASK_MANAGEMENT,
            title: 'New Task Assigned',
            message: 'You have been assigned to "Review batch documentation for BT-2024-003"',
            relatedEntityId: 'task-456',
            relatedEntityType: 'task',
            actionUrl: '/tasks/task-456',
            isRead: false,
            priority: 'normal',
            createdAt: new Date(Date.now() - 1000 * 60 * 15), // 15 minutes ago
            updatedAt: new Date(Date.now() - 1000 * 60 * 15),
        },
        {
            id: '7',
            userId: 'current-user-id',
            type: NotificationType.TEST_RESULT_AVAILABLE,
            category: NotificationCategory.SAMPLE_MANAGEMENT,
            title: 'Test Results Available',
            message: 'Laboratory test results for Sample #S-2024-789 are now available',
            relatedEntityId: 'sample-789',
            relatedEntityType: 'sample',
            actionUrl: '/samples/sample-789',
            isRead: false,
            priority: 'high',
            createdAt: new Date(Date.now() - 1000 * 60 * 90), // 1.5 hours ago
            updatedAt: new Date(Date.now() - 1000 * 60 * 90),
        },
        {
            id: '8',
            userId: 'current-user-id',
            type: NotificationType.MENTION,
            category: NotificationCategory.COLLABORATION,
            title: 'You were mentioned',
            message: 'John Smith mentioned you in a comment on "Q3 Quality Review"',
            relatedEntityId: 'comment-321',
            relatedEntityType: 'comment',
            actionUrl: '/projects/proj-123#comment-321',
            isRead: true,
            readAt: new Date(Date.now() - 1000 * 60 * 60 * 2),
            priority: 'normal',
            createdAt: new Date(Date.now() - 1000 * 60 * 60 * 3), // 3 hours ago
            updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 2),
        },
        {
            id: '9',
            userId: 'current-user-id',
            type: NotificationType.DISPOSITION_FINISHED,
            category: NotificationCategory.DEVIATION_COMPLIANCE,
            title: 'Disposition Completed',
            message: 'Disposition for Batch #BT-2024-002 has been finalized and approved',
            relatedEntityId: 'disp-790',
            relatedEntityType: 'disposition',
            actionUrl: '/clients/jazz-pharma/dispositions/disp-790',
            isRead: true,
            readAt: new Date(Date.now() - 1000 * 60 * 60 * 2),
            priority: 'normal',
            createdAt: new Date(Date.now() - 1000 * 60 * 60 * 3), // 3 hours ago
            updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 2),
        },
        {
            id: '10',
            userId: 'current-user-id',
            type: NotificationType.TEMPLATE_INGESTED,
            category: NotificationCategory.SYSTEM,
            title: 'New Template Ingested',
            message: 'COA template with new stability data column has been successfully ingested',
            priority: 'low',
            isRead: true,
            readAt: new Date(Date.now() - 1000 * 60 * 60 * 24),
            createdAt: new Date(Date.now() - 1000 * 60 * 60 * 25), // 25 hours ago
            updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 24),
        },
    ];

    // Using signals for reactive state management
    private notificationsSignal = signal<Notification[]>(this.mockNotifications);
    
    // Computed values
    notifications = this.notificationsSignal.asReadonly();
    unreadCount = computed(() => this.notificationsSignal().filter((n: Notification) => !n.isRead).length);
    unreadNotifications = computed(() => this.notificationsSignal().filter((n: Notification) => !n.isRead));

    // Get all notifications
    getNotifications(): Observable<Notification[]> {
        return of(this.notificationsSignal()).pipe(delay(100));
    }

    // Get unread notifications
    getUnreadNotifications(): Observable<Notification[]> {
        return of(this.unreadNotifications()).pipe(delay(100));
    }

    // Get notification statistics
    getStats(): Observable<NotificationStats> {
        const notifications = this.notificationsSignal();
        const byCategory: Record<NotificationCategory, number> = {} as any;
        const byPriority: Record<NotificationPriority, number> = {} as any;

        // Initialize counters
        Object.values(NotificationCategory).forEach(cat => byCategory[cat] = 0);
        ['low', 'normal', 'high', 'urgent'].forEach(pri => byPriority[pri as NotificationPriority] = 0);

        // Count by category and priority
        notifications.forEach(n => {
            byCategory[n.category] = (byCategory[n.category] || 0) + 1;
            byPriority[n.priority] = (byPriority[n.priority] || 0) + 1;
        });

        return of({
            total: notifications.length,
            unread: notifications.filter((n: Notification) => !n.isRead).length,
            byCategory,
            byPriority,
        }).pipe(delay(100));
    }

    // Mark notification as read
    markAsRead(notificationId: string): Observable<Notification> {
        const notifications = this.notificationsSignal();
        const notification = notifications.find((n: Notification) => n.id === notificationId);
        
        if (notification && !notification.isRead) {
            const updated = {
                ...notification,
                isRead: true,
                readAt: new Date(),
            };
            
            this.notificationsSignal.set(
                notifications.map((n: Notification) => n.id === notificationId ? updated : n)
            );
            
            return of(updated).pipe(delay(100));
        }
        
        return of(notification!).pipe(delay(100));
    }

    // Mark all as read
    markAllAsRead(): Observable<void> {
        const notifications = this.notificationsSignal();
        const now = new Date();
        
        this.notificationsSignal.set(
            notifications.map((n: Notification) => ({
                ...n,
                isRead: true,
                readAt: n.readAt || now,
            }))
        );
        
        return of(void 0).pipe(delay(100));
    }

    // Delete notification
    deleteNotification(notificationId: string): Observable<void> {
        const notifications = this.notificationsSignal();
        this.notificationsSignal.set(
            notifications.filter((n: Notification) => n.id !== notificationId)
        );
        
        return of(void 0).pipe(delay(100));
    }

    // Simulate adding a new notification (for testing)
    addNotification(notification: Omit<Notification, 'id' | 'createdAt' | 'updatedAt'>): void {
        const newNotification: Notification = {
            ...notification,
            id: `notif-${Date.now()}`,
            createdAt: new Date(),
            updatedAt: new Date(),
        };
        
        this.notificationsSignal.update((notifications: Notification[]) => [newNotification, ...notifications]);
    }

    // Get notifications by category
    getNotificationsByCategory(category: NotificationCategory): Observable<Notification[]> {
        const notifications = this.notificationsSignal().filter(n => n.category === category);
        return of(notifications).pipe(delay(100));
    }

    // Get user notification preferences
    getPreferences(): Observable<NotificationPreferences> {
        // Mock preferences
        return of({
            userId: 'current-user-id',
            channels: {
                inApp: true,
                email: true,
                sms: false,
            },
            enabledTypes: Object.values(NotificationType),
            enabledCategories: Object.values(NotificationCategory),
            quietHoursEnabled: false,
            groupByContext: true,
            desktopNotifications: true,
            soundEnabled: true,
        }).pipe(delay(100));
    }

    // Update user notification preferences
    updatePreferences(preferences: NotificationPreferences): Observable<NotificationPreferences> {
        // In a real app, this would call the API
        return of(preferences).pipe(delay(200));
    }

    // Get security events (for admin dashboard)
    getSecurityEvents(): Observable<SecurityEvent[]> {
        // Mock security events
        const mockEvents: SecurityEvent[] = [
            {
                id: 'sec-1',
                type: 'FAILED_LOGIN',
                severity: 'high',
                userId: 'user-123',
                userEmail: 'suspicious@example.com',
                ipAddress: '192.168.1.100',
                userAgent: 'Mozilla/5.0...',
                location: 'Unknown',
                description: 'Multiple failed login attempts',
                details: { attemptCount: 5, timeWindow: '5 minutes' },
                timestamp: new Date(Date.now() - 1000 * 60 * 45),
                relatedNotificationId: '4',
            },
            {
                id: 'sec-2',
                type: 'PERMISSION_CHANGE',
                severity: 'medium',
                userId: 'admin-456',
                userEmail: 'admin@example.com',
                ipAddress: '10.0.0.50',
                description: 'User role modified',
                details: { 
                    targetUser: 'user-789',
                    oldRole: 'Quality Control Officer',
                    newRole: 'System Administrator'
                },
                timestamp: new Date(Date.now() - 1000 * 60 * 120),
            },
            {
                id: 'sec-3',
                type: 'DEVICE_AUTH',
                severity: 'low',
                userId: 'user-321',
                userEmail: 'user@example.com',
                ipAddress: '192.168.1.50',
                location: 'San Francisco, CA',
                description: 'New device authentication',
                details: { deviceType: 'Desktop', browser: 'Chrome' },
                timestamp: new Date(Date.now() - 1000 * 60 * 30),
            },
        ];
        return of(mockEvents).pipe(delay(100));
    }

    // Search notifications
    searchNotifications(query: string): Observable<Notification[]> {
        const lowerQuery = query.toLowerCase();
        const filtered = this.notificationsSignal().filter(n =>
            n.title.toLowerCase().includes(lowerQuery) ||
            n.message.toLowerCase().includes(lowerQuery)
        );
        return of(filtered).pipe(delay(100));
    }

    // Helper to get type-to-category mapping
    getCategoryForType(type: NotificationType): NotificationCategory {
        const typeToCategory: Record<string, NotificationCategory> = {
            // Security
            DEVICE_AUTH_ALERT: NotificationCategory.SYSTEM_SECURITY,
            LOGIN_ACTIVITY: NotificationCategory.SYSTEM_SECURITY,
            PASSWORD_CHANGE: NotificationCategory.SYSTEM_SECURITY,
            PASSWORD_RESET: NotificationCategory.SYSTEM_SECURITY,
            FAILED_LOGIN_ATTEMPT: NotificationCategory.SYSTEM_SECURITY,
            PERMISSION_CHANGE: NotificationCategory.SYSTEM_SECURITY,
            ACCOUNT_LOCKOUT: NotificationCategory.SYSTEM_SECURITY,
            USER_ROLE_MODIFIED: NotificationCategory.SYSTEM_SECURITY,
            SYSTEM_CONFIG_CHANGE: NotificationCategory.SYSTEM_SECURITY,
            SUSPICIOUS_ACTIVITY: NotificationCategory.SYSTEM_SECURITY,
            
            // Project
            PROJECT_CREATED: NotificationCategory.PROJECT_LIFECYCLE,
            PROJECT_DRAFT_APPROVAL: NotificationCategory.PROJECT_LIFECYCLE,
            PROJECT_STATUS_CHANGE: NotificationCategory.PROJECT_LIFECYCLE,
            PROJECT_TIMELINE_UPDATE: NotificationCategory.PROJECT_LIFECYCLE,
            PROJECT_DEADLINE_WARNING: NotificationCategory.PROJECT_LIFECYCLE,
            PROJECT_COMPLETED: NotificationCategory.PROJECT_LIFECYCLE,
            
            // Tasks
            TASK_ASSIGNED: NotificationCategory.TASK_MANAGEMENT,
            TASK_REASSIGNED: NotificationCategory.TASK_MANAGEMENT,
            TASK_PRIORITY_CHANGE: NotificationCategory.TASK_MANAGEMENT,
            TASK_DUE_DATE_CHANGE: NotificationCategory.TASK_MANAGEMENT,
            TASK_STATUS_UPDATE: NotificationCategory.TASK_MANAGEMENT,
            TASK_COMPLETED: NotificationCategory.TASK_MANAGEMENT,
            TASK_COMMENT: NotificationCategory.TASK_MANAGEMENT,
            
            // Documents
            DOCUMENT_UPLOAD: NotificationCategory.DOCUMENT_WORKFLOW,
            DOCUMENT_APPROVED: NotificationCategory.DOCUMENT_WORKFLOW,
            DOCUMENT_REJECTED: NotificationCategory.DOCUMENT_WORKFLOW,
            DOCUMENT_VERSION_UPDATE: NotificationCategory.DOCUMENT_WORKFLOW,
            DOCUMENT_REVIEW_REQUEST: NotificationCategory.DOCUMENT_WORKFLOW,
            DOCUMENT_COMMENT: NotificationCategory.DOCUMENT_WORKFLOW,
            DOCUMENT_SHARED: NotificationCategory.DOCUMENT_WORKFLOW,
            
            // Samples
            SAMPLE_REQUEST: NotificationCategory.SAMPLE_MANAGEMENT,
            SAMPLE_COLLECTION: NotificationCategory.SAMPLE_MANAGEMENT,
            LAB_TEST_STATUS: NotificationCategory.SAMPLE_MANAGEMENT,
            TEST_RESULT_AVAILABLE: NotificationCategory.SAMPLE_MANAGEMENT,
            OUT_OF_SPEC_ALERT: NotificationCategory.SAMPLE_MANAGEMENT,
            SAMPLE_READY_FOR_INSPECTION: NotificationCategory.SAMPLE_MANAGEMENT,
            
            // Deviations
            DEVIATION_CREATED: NotificationCategory.DEVIATION_COMPLIANCE,
            DEVIATION_ALERT: NotificationCategory.DEVIATION_COMPLIANCE,
            DISPOSITION_CREATED: NotificationCategory.DEVIATION_COMPLIANCE,
            DISPOSITION_FINISHED: NotificationCategory.DEVIATION_COMPLIANCE,
            DISPOSITION_UPDATED: NotificationCategory.DEVIATION_COMPLIANCE,
            CHANGE_CONTROL_CREATED: NotificationCategory.DEVIATION_COMPLIANCE,
            QUALITY_EXCEPTION: NotificationCategory.DEVIATION_COMPLIANCE,
            
            // Collaboration
            MENTION: NotificationCategory.COLLABORATION,
            DISCUSSION_THREAD_UPDATE: NotificationCategory.COLLABORATION,
            COMMENT_REPLY: NotificationCategory.COLLABORATION,
            COMMENT_REACTION: NotificationCategory.COLLABORATION,
            TEAM_ASSIGNMENT: NotificationCategory.COLLABORATION,
        };
        
        return typeToCategory[type] || NotificationCategory.SYSTEM;
    }
}

