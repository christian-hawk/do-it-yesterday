# Notification Feature - Developer Guide

This guide explains how to integrate and use the notification system in your modules. The notification system provides multi-channel delivery (in-app, email, SMS) with user preference management and real-time WebSocket updates.

## Table of Contents

1. [Overview](#overview)
2. [Module Setup](#module-setup)
3. [Creating Notifications](#creating-notifications)
4. [Notification Types and Categories](#notification-types-and-categories)
5. [Examples](#examples)
6. [Best Practices](#best-practices)
7. [Error Handling](#error-handling)
8. [Testing](#testing)

## Overview

The notification system is built on NestJS and provides:

- **Multi-channel delivery**: In-app (WebSocket), Email, SMS
- **User preferences**: Users can control which notifications they receive
- **Priority-based delivery**: Urgent notifications bypass quiet hours
- **Automatic delivery**: Notifications are queued via SQS and delivered asynchronously
- **Security events**: Special handling for security-related notifications

### Key Components

- **NotificationService**: Main service for creating notifications
- **NotificationDeliveryService**: Handles multi-channel delivery
- **NotificationsModule**: Module that exports NotificationService for use in other modules

## Module Setup

To use notifications in your module, you need to:

1. Import `NotificationsModule` in your module
2. Inject `NotificationService` in your service/controller

### Step 1: Import NotificationsModule

In your module file (e.g., `your-module.module.ts`):

```typescript
import { Module } from '@nestjs/common';
import { NotificationsModule } from '@qc/modules/notifications';
import { YourService } from './services/your.service';

@Module({
    imports: [
        NotificationsModule, // Add this import
        // ... other imports
    ],
    providers: [YourService],
    // ...
})
export class YourModule {}
```

### Step 2: Inject NotificationService

In your service file (e.g., `your.service.ts`):

```typescript
import { Injectable } from '@nestjs/common';
import { NotificationService } from '@qc/modules/notifications/services/notification.service';
import { NotificationType, NotificationCategory, NotificationPriority } from '@qc/modules/notifications/enums';

@Injectable()
export class YourService {
    constructor(
        private readonly notificationService: NotificationService,
        // ... other dependencies
    ) {}
}
```

## Creating Notifications

### Basic Notification

Use the `create()` method to create a notification:

```typescript
await this.notificationService.create({
    userId: 'user-uuid-here',
    type: NotificationType.PROJECT_CREATED,
    category: NotificationCategory.PROJECT_LIFECYCLE,
    priority: NotificationPriority.NORMAL,
    title: 'New Project Assigned',
    message: 'You have been assigned to project "Project X"',
    metadata: {
        projectId: '123',
        projectName: 'Project X',
    },
    actionUrl: '/projects/123',
    relatedEntityId: '123',
    relatedEntityType: 'project',
});
```

### Required Fields

- **userId**: UUID of the user who will receive the notification
- **type**: One of the `NotificationType` enum values
- **category**: One of the `NotificationCategory` enum values
- **priority**: One of the `NotificationPriority` enum values (`URGENT`, `HIGH`, `NORMAL`, `LOW`)
- **title**: Notification title (max 255 characters)
- **message**: Notification message content

### Optional Fields

- **metadata**: JSON object with additional context (e.g., `{ projectId: '123', projectName: 'Project X' }`)
- **actionUrl**: URL path to navigate when notification is clicked (e.g., `/projects/123`)
- **relatedEntityId**: UUID of the related entity (e.g., project ID, task ID)
- **relatedEntityType**: Type of related entity (e.g., `'project'`, `'task'`, `'document'`)

### Security Event Notifications

For security-related notifications, use `createSecurityEvent()`:

```typescript
await this.notificationService.createSecurityEvent(
    {
        userId: 'user-uuid-here',
        type: NotificationType.FAILED_LOGIN_ATTEMPT,
        category: NotificationCategory.SYSTEM_SECURITY,
        priority: NotificationPriority.HIGH,
        title: 'Failed Login Attempt',
        message: 'Multiple failed login attempts detected from IP 192.168.1.1',
        metadata: {
            ipAddress: '192.168.1.1',
            attemptCount: 3,
        },
    },
    {
        eventType: SecurityEventType.FAILED_LOGIN,
        severity: 'high',
        ipAddress: '192.168.1.1',
        userAgent: 'Mozilla/5.0...',
        location: 'Toronto, Canada',
        requiresAction: true,
    },
);
```

Security events are tracked separately for audit and monitoring purposes.

## Notification Types and Categories

### Notification Categories

```typescript
enum NotificationCategory {
    SYSTEM_SECURITY = 'SYSTEM_SECURITY',
    PROJECT_LIFECYCLE = 'PROJECT_LIFECYCLE',
    TASK_MANAGEMENT = 'TASK_MANAGEMENT',
    DOCUMENT_WORKFLOW = 'DOCUMENT_WORKFLOW',
    SAMPLE_MANAGEMENT = 'SAMPLE_MANAGEMENT',
    DEVIATION_COMPLIANCE = 'DEVIATION_COMPLIANCE',
    COLLABORATION = 'COLLABORATION',
    SYSTEM = 'SYSTEM',
}
```

### Notification Priorities

```typescript
enum NotificationPriority {
    URGENT = 'urgent', // Bypasses quiet hours, always delivered
    HIGH = 'high', // Important notifications
    NORMAL = 'normal', // Standard notifications
    LOW = 'low', // Low-priority notifications
}
```

### Common Notification Types

#### Project Lifecycle

- `PROJECT_CREATED`
- `PROJECT_APPROVED`
- `PROJECT_REJECTED`
- `PROJECT_STATUS_CHANGED`
- `PROJECT_DEADLINE_APPROACHING_48H`
- `PROJECT_DEADLINE_APPROACHING_24H`
- `PROJECT_DEADLINE_APPROACHING_8H`
- `PROJECT_OVERDUE`
- `PROJECT_COMPLETED`

#### Task Management

- `TASK_ASSIGNED`
- `TASK_REASSIGNED`
- `TASK_PRIORITY_CHANGED`
- `TASK_DUE_DATE_MODIFIED`
- `TASK_STATUS_UPDATED`
- `TASK_COMPLETED`
- `TASK_COMMENT_ADDED`
- `TASK_OVERDUE`

#### Document Workflow

- `DOCUMENT_UPLOADED`
- `DOCUMENT_REVIEW_REQUEST`
- `DOCUMENT_APPROVAL_REQUEST`
- `DOCUMENT_APPROVED`
- `DOCUMENT_REJECTED`
- `DOCUMENT_VERSION_UPDATED`
- `DOCUMENT_COMMENT_ADDED`

#### System Security

- `DEVICE_AUTHENTICATION_ALERT`
- `LOGIN_ACTIVITY`
- `LOGIN_SUCCESS`
- `FAILED_LOGIN_ATTEMPT`
- `MULTIPLE_FAILED_LOGINS`
- `PASSWORD_CHANGED`
- `ACCOUNT_LOCKOUT`
- `USER_ROLE_MODIFIED`

For a complete list, see: `backend/src/modules/notifications/enums/notification-type.enum.ts`

## Examples

### Example 1: Project Assignment Notification

```typescript
import { Injectable } from '@nestjs/common';
import { NotificationService } from '@qc/modules/notifications/services/notification.service';
import { NotificationType, NotificationCategory, NotificationPriority } from '@qc/modules/notifications/enums';

@Injectable()
export class ProjectService {
    constructor(private readonly notificationService: NotificationService) {}

    async assignProjectToUser(projectId: string, userId: string, projectName: string) {
        // ... your project assignment logic ...

        // Send notification
        try {
            await this.notificationService.create({
                userId,
                type: NotificationType.PROJECT_ASSIGNED,
                category: NotificationCategory.PROJECT_LIFECYCLE,
                priority: NotificationPriority.NORMAL,
                title: `Project Assigned: ${projectName}`,
                message: `You have been assigned to project "${projectName}". Please review the project details.`,
                metadata: {
                    projectId,
                    projectName,
                    assignedAt: new Date().toISOString(),
                },
                actionUrl: `/projects/${projectId}`,
                relatedEntityId: projectId,
                relatedEntityType: 'project',
            });
        } catch (error) {
            // Log error but don't fail the assignment
            this.logger.error(`Failed to send notification: ${error.message}`);
        }
    }
}
```

### Example 2: Task Due Date Reminder

```typescript
async sendTaskDueDateReminder(taskId: string, userId: string, taskTitle: string, dueDate: Date) {
    const daysUntilDue = Math.ceil((dueDate.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));

    let notificationType: NotificationType;
    let priority: NotificationPriority;

    if (daysUntilDue <= 0) {
        notificationType = NotificationType.TASK_OVERDUE;
        priority = NotificationPriority.URGENT;
    } else if (daysUntilDue <= 1) {
        notificationType = NotificationType.TASK_DUE_DATE_MODIFIED;
        priority = NotificationPriority.HIGH;
    } else {
        notificationType = NotificationType.TASK_DUE_DATE_MODIFIED;
        priority = NotificationPriority.NORMAL;
    }

    await this.notificationService.create({
        userId,
        type: notificationType,
        category: NotificationCategory.TASK_MANAGEMENT,
        priority,
        title: daysUntilDue <= 0
            ? `Task Overdue: ${taskTitle}`
            : `Task Due Soon: ${taskTitle}`,
        message: daysUntilDue <= 0
            ? `The task "${taskTitle}" is overdue. Please complete it as soon as possible.`
            : `The task "${taskTitle}" is due in ${daysUntilDue} day(s).`,
        metadata: {
            taskId,
            taskTitle,
            dueDate: dueDate.toISOString(),
            daysUntilDue,
        },
        actionUrl: `/tasks/${taskId}`,
        relatedEntityId: taskId,
        relatedEntityType: 'task',
    });
}
```

### Example 3: Notifying Multiple Users

```typescript
import { RbacService } from '@qc/modules/rbac/services/rbac.service';
import { UserRole } from '@qc/shared/enums';

async notifyRelevantUsers(
    notificationType: NotificationType,
    priority: NotificationPriority,
    title: string,
    message: string,
    metadata: Record<string, any>,
) {
    // Get users by role
    const qcOfficers = await this.rbacService.getUsersByRole(UserRole.QC_OFFICER);
    const systemAdmins = await this.rbacService.getUsersByRole(UserRole.SYSTEM_ADMIN);

    const usersToNotify = [...qcOfficers, ...systemAdmins];

    // Remove duplicates
    const uniqueUsers = Array.from(
        new Map(usersToNotify.map((user) => [user.id, user])).values()
    );

    // Send notification to each user
    for (const user of uniqueUsers) {
        try {
            await this.notificationService.create({
                userId: user.id,
                type: notificationType,
                category: NotificationCategory.DEVIATION_COMPLIANCE,
                priority,
                title,
                message,
                metadata,
            });
        } catch (error) {
            this.logger.error(`Failed to send notification to user ${user.id}:`, error);
            // Continue with other users even if one fails
        }
    }
}
```

### Example 4: Real-World Example (Confirmatory Testing)

This example is taken from the Confirmatory Testing module:

```typescript
// From: backend/src/modules/confirmatory-testing/services/confirmatory-testing-reminder.service.ts

private async sendDueTodayNotification(
    schedule: ConfirmatoryTestingScheduleEntity,
    yearlyTest: YearlyTestRecordEntity,
): Promise<void> {
    const title = `Confirmatory Testing Due Today - ${schedule.productNumber}`;
    const message = `Confirmatory testing for ${schedule.productBrandName} (${schedule.productNumber}) is scheduled for TODAY (Year ${yearlyTest.year}). Please ensure testing is completed.`;

    await this.sendNotificationToRelevantUsers(
        schedule,
        yearlyTest,
        NotificationType.CONFIRMATORY_TESTING_DUE_TODAY,
        NotificationPriority.URGENT,
        title,
        message,
    );
}

private async sendNotificationToRelevantUsers(
    schedule: ConfirmatoryTestingScheduleEntity,
    yearlyTest: YearlyTestRecordEntity,
    notificationType: NotificationType,
    priority: NotificationPriority,
    title: string,
    message: string,
): Promise<void> {
    // Get QC Officers and System Administrators
    const qcOfficers = await this.rbacService.getUsersByRole(UserRole.QC_OFFICER);
    const systemAdmins = await this.rbacService.getUsersByRole(UserRole.SYSTEM_ADMIN);

    const usersToNotify = [...qcOfficers, ...systemAdmins];
    const uniqueUsers = Array.from(
        new Map(usersToNotify.map((user) => [user.id, user])).values()
    );

    for (const user of uniqueUsers) {
        try {
            await this.notificationService.create({
                userId: user.id,
                type: notificationType,
                category: NotificationCategory.DEVIATION_COMPLIANCE,
                priority,
                title,
                message,
                metadata: {
                    scheduleId: schedule.id,
                    yearlyTestId: yearlyTest.id,
                    productId: schedule.productId,
                    productNumber: schedule.productNumber,
                    productBrandName: schedule.productBrandName,
                    year: yearlyTest.year,
                    scheduledDate: yearlyTest.scheduledDate?.toISOString(),
                },
                actionUrl: `/reports/confirmatory-testing?scheduleId=${schedule.id}`,
                relatedEntityId: schedule.id,
                relatedEntityType: 'confirmatory-testing-schedule',
            });
        } catch (error) {
            this.logger.error(`Failed to send notification to user ${user.id}:`, error);
        }
    }
}
```

## Best Practices

### 1. Error Handling

Always wrap notification creation in try-catch blocks. Notification failures should not break your main business logic:

```typescript
try {
    await this.notificationService.create({
        /* ... */
    });
} catch (error) {
    this.logger.error(`Failed to send notification: ${error.message}`);
    // Continue with your business logic
}
```

### 2. User Preferences

The notification service automatically checks user preferences. If a user has disabled notifications for a category, a `BadRequestException` will be thrown. Handle this gracefully:

```typescript
try {
    await this.notificationService.create({
        /* ... */
    });
} catch (error) {
    if (error instanceof BadRequestException) {
        // User has disabled this category - this is expected behavior
        this.logger.debug(`Notification blocked by user preferences: ${error.message}`);
    } else {
        // Unexpected error
        this.logger.error(`Failed to send notification: ${error.message}`);
    }
}
```

### 3. Priority Selection

Choose appropriate priorities:

- **URGENT**: Critical issues requiring immediate attention (e.g., overdue tasks, security alerts)
- **HIGH**: Important but not critical (e.g., deadline approaching in 24 hours)
- **NORMAL**: Standard notifications (e.g., task assignments, document uploads)
- **LOW**: Informational notifications (e.g., system updates, announcements)

### 4. Metadata Usage

Include relevant context in metadata for better notification handling:

```typescript
metadata: {
    // Entity identifiers
    projectId: '123',
    taskId: '456',

    // Human-readable information
    projectName: 'Project X',
    taskTitle: 'Review Document',

    // Timestamps
    dueDate: '2024-01-15T10:00:00Z',
    assignedAt: new Date().toISOString(),

    // Additional context
    previousStatus: 'draft',
    newStatus: 'approved',
}
```

### 5. Action URLs

Always provide `actionUrl` when possible to improve user experience:

```typescript
actionUrl: `/projects/${projectId}`,
// or
actionUrl: `/tasks/${taskId}?highlight=true`,
```

### 6. Batch Notifications

When notifying multiple users, send notifications individually and handle errors per user:

```typescript
for (const user of users) {
    try {
        await this.notificationService.create({
            userId: user.id,
            // ... other fields
        });
    } catch (error) {
        // Log but continue with other users
        this.logger.error(`Failed to notify user ${user.id}:`, error);
    }
}
```

### 7. Async Operations

Notification creation is asynchronous and doesn't block. The notification is queued via SQS and delivered asynchronously. You don't need to await the delivery, only the creation:

```typescript
// This is fine - notification will be delivered asynchronously
await this.notificationService.create({
    /* ... */
});
```

## Error Handling

### Common Exceptions

1. **BadRequestException**:
    - User has disabled notifications for the category
    - Invalid notification data (missing required fields, invalid enum values)
    - Solution: Check user preferences or validate data before creating

2. **NotFoundException**:
    - User not found (when checking preferences)
    - Solution: Ensure the userId is valid

### Error Handling Pattern

```typescript
async sendNotification(userId: string, data: CreateNotificationDto) {
    try {
        await this.notificationService.create({
            userId,
            ...data,
        });
        this.logger.debug(`Notification sent to user ${userId}`);
    } catch (error) {
        if (error instanceof BadRequestException) {
            // User preferences blocked this notification
            this.logger.debug(`Notification blocked for user ${userId}: ${error.message}`);
        } else {
            // Unexpected error - log but don't fail the operation
            this.logger.error(`Failed to send notification to user ${userId}:`, error);
        }
        // Don't rethrow - notification failure shouldn't break business logic
    }
}
```

## Testing

### Unit Testing

Mock the `NotificationService` in your tests:

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { NotificationService } from '@qc/modules/notifications/services/notification.service';

describe('YourService', () => {
    let service: YourService;
    let notificationService: jest.Mocked<NotificationService>;

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                YourService,
                {
                    provide: NotificationService,
                    useValue: {
                        create: jest.fn(),
                        createSecurityEvent: jest.fn(),
                    },
                },
            ],
        }).compile();

        service = module.get<YourService>(YourService);
        notificationService = module.get(NotificationService);
    });

    it('should send notification when project is assigned', async () => {
        // Arrange
        const userId = 'user-123';
        const projectId = 'project-456';

        // Act
        await service.assignProjectToUser(projectId, userId, 'Test Project');

        // Assert
        expect(notificationService.create).toHaveBeenCalledWith(
            expect.objectContaining({
                userId,
                type: NotificationType.PROJECT_ASSIGNED,
                category: NotificationCategory.PROJECT_LIFECYCLE,
            }),
        );
    });
});
```

### Integration Testing

For integration tests, you can use the real `NotificationService`:

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { NotificationsModule } from '@qc/modules/notifications';

describe('YourService Integration', () => {
    let service: YourService;
    let notificationService: NotificationService;

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            imports: [NotificationsModule],
            providers: [YourService],
        }).compile();

        service = module.get<YourService>(YourService);
        notificationService = module.get<NotificationService>(NotificationService);
    });

    it('should create notification in database', async () => {
        // Your test implementation
    });
});
```

## Additional Resources

- **Notification Module Source**: `backend/src/modules/notifications/`
- **Notification Service**: `backend/src/modules/notifications/services/notification.service.ts`
- **Notification Types**: `backend/src/modules/notifications/enums/notification-type.enum.ts`
- **Notification Categories**: `backend/src/modules/notifications/enums/notification-category.enum.ts`
- **API Documentation**: http://localhost:8000/api-docs (Swagger UI)

## Support

For questions or issues with the notification system:

1. Check the existing notification types to see if one matches your use case
2. Review the examples in this guide
3. Check the Confirmatory Testing module for a real-world implementation
4. Consult the API documentation at `/api-docs`

