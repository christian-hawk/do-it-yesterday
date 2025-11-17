# 📚 Notification System - Integration Examples

## 🎯 How to Use Notifications in Your Feature

This guide shows real-world examples of how to integrate the notification system into your feature modules.

---

## 🔧 Setup (One-Time)

### **1. Import the Notification Module**

In your feature module:

```typescript
// your-feature.module.ts
import { NotificationsModule } from '@qc/modules/notifications';

@Module({
    imports: [
        NotificationsModule, // ← Add this
        // ... other imports
    ],
    // ...
})
export class YourFeatureModule {}
```

### **2. Inject the Service**

In your feature service:

```typescript
// your-feature.service.ts
import { NotificationService } from '@qc/modules/notifications';
import { NotificationType, NotificationCategory } from '@qc/modules/notifications/enums';

@Injectable()
export class YourFeatureService {
    constructor(
        private readonly notificationService: NotificationService, // ← Inject this
        // ... other services
    ) {}
}
```

---

## 📋 Common Scenarios

### **Scenario 1: Project Created Notification**

```typescript
// project.service.ts
async createProject(data: CreateProjectDto, userId: string): Promise<Project> {
  // 1. Create the project
  const project = await this.projectRepository.save({
    ...data,
    createdBy: userId,
  });

  // 2. Notify the assigned QCO
  await this.notificationService.create({
    userId: project.qcoUserId,
    type: NotificationType.DRAFT_PROJECT_CREATED,
    category: NotificationCategory.PROJECT_LIFECYCLE,
    priority: 'high',
    title: 'New Draft Project Created',
    message: `Draft project "${project.name}" requires your verification`,
    metadata: {
      projectId: project.id,
      projectName: project.name,
      createdBy: userId,
      lotNumber: project.lotNumber,
    },
    actionUrl: `/projects/${project.id}/verify`,
    relatedEntityId: project.id,
    relatedEntityType: 'project',
  });

  return project;
}
```

### **Scenario 2: Task Assignment**

```typescript
// task.service.ts
async assignTask(taskId: string, assignedToId: string): Promise<Task> {
  const task = await this.taskRepository.findOne(taskId);
  task.assignedTo = assignedToId;
  await this.taskRepository.save(task);

  // Notify the assigned user
  await this.notificationService.create({
    userId: assignedToId,
    type: NotificationType.TASK_ASSIGNED,
    category: NotificationCategory.TASK_MANAGEMENT,
    priority: task.priority === 'urgent' ? 'high' : 'normal',
    title: 'New Task Assigned',
    message: `You have been assigned: "${task.title}"`,
    metadata: {
      taskId: task.id,
      taskTitle: task.title,
      taskPriority: task.priority,
      dueDate: task.dueDate,
      projectId: task.projectId,
    },
    actionUrl: `/tasks/${taskId}`,
    relatedEntityId: taskId,
    relatedEntityType: 'task',
  });

  return task;
}
```

### **Scenario 3: Security Event (Failed Login)**

```typescript
// auth.service.ts
async handleFailedLogin(email: string, ipAddress: string, userAgent: string): Promise<void> {
  const user = await this.userRepository.findByEmail(email);

  if (!user) {
    return; // Don't reveal if user exists
  }

  // Increment failed attempts
  user.failedLoginAttempts += 1;
  await this.userRepository.save(user);

  // If 3+ failed attempts, create security notification
  if (user.failedLoginAttempts >= 3) {
    await this.notificationService.createSecurityEvent(
      {
        userId: user.id,
        type: NotificationType.MULTIPLE_FAILED_LOGINS,
        category: NotificationCategory.SYSTEM_SECURITY,
        priority: 'urgent',
        title: '⚠️ Multiple Failed Login Attempts',
        message: `${user.failedLoginAttempts} failed login attempts detected from IP ${ipAddress}`,
        metadata: {
          ipAddress,
          userAgent,
          attemptCount: user.failedLoginAttempts,
          timeWindow: '5 minutes',
        },
        actionUrl: '/security/activity',
      },
      {
        eventType: 'FAILED_LOGIN',
        severity: 'high',
        userId: user.id,
        ipAddress,
        userAgent,
        details: {
          attemptCount: user.failedLoginAttempts,
          email: user.email,
        },
        requiresAction: true,
      }
    );

    // Also notify all administrators
    const admins = await this.userRepository.findByRole(UserRole.SYSTEM_ADMINISTRATOR);
    for (const admin of admins) {
      await this.notificationService.create({
        userId: admin.id,
        type: NotificationType.MULTIPLE_FAILED_LOGINS,
        category: NotificationCategory.SYSTEM_SECURITY,
        priority: 'urgent',
        title: 'Security Alert: Suspicious Login Activity',
        message: `User ${user.email} has ${user.failedLoginAttempts} failed login attempts`,
        actionUrl: `/admin/users/${user.id}/security`,
      });
    }
  }
}
```

### **Scenario 4: Test Result Available (Out-of-Spec Alert)**

```typescript
// sample.service.ts
async uploadTestResult(sampleId: string, testResult: TestResultDto): Promise<void> {
  const sample = await this.sampleRepository.findOne(sampleId);

  // Save test result
  await this.testResultRepository.save({
    sampleId,
    ...testResult,
  });

  // Determine if out of specification
  const isOutOfSpec = this.isOutOfSpecification(testResult);

  // Notify disposition consultant
  await this.notificationService.create({
    userId: sample.dispositionConsultantId,
    type: isOutOfSpec ? NotificationType.OUT_OF_SPEC_ALERT : NotificationType.TEST_RESULT_AVAILABLE,
    category: NotificationCategory.SAMPLE_MANAGEMENT,
    priority: isOutOfSpec ? 'urgent' : 'high',
    title: isOutOfSpec ? '🚨 Out-of-Spec Test Result' : 'Test Result Available',
    message: `Test results for ${sample.productName} (Lot: ${sample.lotNumber}) are now available${isOutOfSpec ? ' - OUT OF SPECIFICATION' : ''}`,
    metadata: {
      sampleId: sample.id,
      productName: sample.productName,
      lotNumber: sample.lotNumber,
      testType: testResult.testType,
      result: testResult.value,
      specification: testResult.acceptanceCriteria,
      isOutOfSpec,
    },
    actionUrl: `/samples/${sampleId}/results`,
    relatedEntityId: sampleId,
    relatedEntityType: 'sample',
  });
}
```

### **Scenario 5: Document Upload Notification**

```typescript
// document.service.ts
async uploadDocument(file: Express.Multer.File, metadata: DocumentMetadata): Promise<Document> {
  // Upload document
  const document = await this.documentRepository.save({
    filename: file.originalname,
    ...metadata,
  });

  // Notify reviewer
  await this.notificationService.create({
    userId: metadata.reviewerId,
    type: NotificationType.DOCUMENT_REVIEW_REQUEST,
    category: NotificationCategory.DOCUMENT_WORKFLOW,
    priority: 'normal',
    title: 'Document Review Request',
    message: `New document "${file.originalname}" requires your review`,
    metadata: {
      documentId: document.id,
      filename: file.originalname,
      documentType: metadata.documentType,
      uploadedBy: metadata.uploadedBy,
      projectId: metadata.projectId,
    },
    actionUrl: `/documents/${document.id}/review`,
    relatedEntityId: document.id,
    relatedEntityType: 'document',
  });

  return document;
}
```

### **Scenario 6: @Mention in Comment**

```typescript
// comment.service.ts
async createComment(data: CreateCommentDto, userId: string): Promise<Comment> {
  const comment = await this.commentRepository.save({
    ...data,
    createdBy: userId,
  });

  // Extract @mentions from comment text
  const mentions = this.extractMentions(data.text);

  // Notify each mentioned user
  for (const mentionedUserId of mentions) {
    await this.notificationService.create({
      userId: mentionedUserId,
      type: NotificationType.MENTION,
      category: NotificationCategory.COLLABORATION,
      priority: 'normal',
      title: 'You were mentioned',
      message: `${data.authorName} mentioned you in a comment`,
      metadata: {
        commentId: comment.id,
        commentText: data.text,
        authorName: data.authorName,
        contextType: data.contextType,
        contextId: data.contextId,
      },
      actionUrl: `/discussions/${data.contextId}#comment-${comment.id}`,
      relatedEntityId: comment.id,
      relatedEntityType: 'comment',
    });
  }

  return comment;
}

private extractMentions(text: string): string[] {
  const mentionRegex = /@\[([^\]]+)\]\(([^)]+)\)/g;
  const mentions: string[] = [];
  let match;

  while ((match = mentionRegex.exec(text)) !== null) {
    mentions.push(match[2]); // Extract user ID from @[Name](userId)
  }

  return mentions;
}
```

### **Scenario 7: Deadline Approaching (Cron Job)**

```typescript
// project-deadline.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { NotificationService } from '@qc/modules/notifications';
import { NotificationType, NotificationCategory } from '@qc/modules/notifications/enums';

@Injectable()
export class ProjectDeadlineService {
    private readonly logger = new Logger(ProjectDeadlineService.name);

    constructor(
        private readonly projectRepository: ProjectRepository,
        private readonly notificationService: NotificationService,
    ) {}

    @Cron('0 */6 * * *') // Every 6 hours
    async checkDeadlines(): Promise<void> {
        this.logger.log('Checking project deadlines...');

        const now = new Date();
        const in48Hours = new Date(now.getTime() + 48 * 60 * 60 * 1000);
        const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);
        const in8Hours = new Date(now.getTime() + 8 * 60 * 60 * 1000);

        const projects = await this.projectRepository.findActiveProjects();

        for (const project of projects) {
            const deadline = new Date(project.deadline);
            const lastNotified = project.lastDeadlineNotification;

            // 48 hours warning
            if (deadline <= in48Hours && deadline > in24Hours && !this.wasNotifiedRecently(lastNotified, 48)) {
                await this.sendDeadlineNotification(project, '48H');
            }
            // 24 hours warning
            else if (deadline <= in24Hours && deadline > in8Hours && !this.wasNotifiedRecently(lastNotified, 24)) {
                await this.sendDeadlineNotification(project, '24H');
            }
            // 8 hours warning (urgent)
            else if (deadline <= in8Hours && deadline > now && !this.wasNotifiedRecently(lastNotified, 8)) {
                await this.sendDeadlineNotification(project, '8H');
            }
        }
    }

    private async sendDeadlineNotification(project: any, timeframe: string): Promise<void> {
        const typeMap = {
            '48H': NotificationType.PROJECT_DEADLINE_APPROACHING_48H,
            '24H': NotificationType.PROJECT_DEADLINE_APPROACHING_24H,
            '8H': NotificationType.PROJECT_DEADLINE_APPROACHING_8H,
        };

        const priorityMap = {
            '48H': 'normal',
            '24H': 'high',
            '8H': 'urgent',
        };

        // Notify QCO, PM, and DC
        const usersToNotify = [project.qcoUserId, project.pmUserId, project.dcUserId].filter(Boolean);

        for (const userId of usersToNotify) {
            await this.notificationService.create({
                userId,
                type: typeMap[timeframe],
                category: NotificationCategory.PROJECT_LIFECYCLE,
                priority: priorityMap[timeframe],
                title: `⏰ Project Deadline in ${timeframe.replace('H', ' Hours')}`,
                message: `Project "${project.name}" deadline is in ${timeframe.replace('H', ' hours')}`,
                metadata: {
                    projectId: project.id,
                    projectName: project.name,
                    deadline: project.deadline,
                    timeframe,
                },
                actionUrl: `/projects/${project.id}`,
            });
        }

        // Update last notified timestamp
        project.lastDeadlineNotification = new Date();
        await this.projectRepository.save(project);
    }

    private wasNotifiedRecently(lastNotified: Date | null, hours: number): boolean {
        if (!lastNotified) return false;
        const threshold = new Date(Date.now() - hours * 60 * 60 * 1000);
        return lastNotified > threshold;
    }
}
```

### **Scenario 8: Permission Change (Admin Action)**

```typescript
// admin.service.ts
async changeUserPermissions(
  userId: string,
  newPermissions: string[],
  adminId: string
): Promise<void> {
  const user = await this.userRepository.findOne(userId);
  const admin = await this.userRepository.findOne(adminId);

  const oldPermissions = user.permissions;
  user.permissions = newPermissions;
  await this.userRepository.save(user);

  // Notify the user
  await this.notificationService.create({
    userId,
    type: NotificationType.PERMISSION_CHANGE,
    category: NotificationCategory.SYSTEM_SECURITY,
    priority: 'high',
    title: 'Your Permissions Have Been Updated',
    message: `Your account permissions were modified by ${admin.email}`,
    metadata: {
      oldPermissions,
      newPermissions,
      changedBy: admin.email,
      changedAt: new Date().toISOString(),
    },
    actionUrl: '/profile/permissions',
  });

  // Notify all administrators
  const admins = await this.userRepository.findByRole(UserRole.SYSTEM_ADMINISTRATOR);
  for (const adminUser of admins) {
    await this.notificationService.create({
      userId: adminUser.id,
      type: NotificationType.PERMISSION_CHANGE,
      category: NotificationCategory.SYSTEM_SECURITY,
      priority: 'normal',
      title: 'User Permissions Modified',
      message: `${admin.email} changed permissions for ${user.email}`,
      actionUrl: `/admin/audit/users/${userId}`,
    });
  }
}
```

---

## 🔥 Advanced Patterns

### **Pattern 1: Notify Multiple Users**

```typescript
async notifyProjectTeam(projectId: string, notificationData: Partial<CreateNotificationDto>): Promise<void> {
  const project = await this.projectRepository.findOne(projectId, {
    relations: ['team'],
  });

  const teamMembers = project.team; // Array of user IDs

  // Create notification for each team member
  for (const member of teamMembers) {
    await this.notificationService.create({
      userId: member.id,
      ...notificationData,
      metadata: {
        ...notificationData.metadata,
        teamSize: teamMembers.length,
      },
    });
  }
}
```

### **Pattern 2: Conditional Notifications (Based on User Role)**

```typescript
async sendNotificationBasedOnRole(userId: string, event: string): Promise<void> {
  const user = await this.userRepository.findOne(userId);

  let notificationType: NotificationType;
  let priority: string;

  switch (user.role) {
    case UserRole.SYSTEM_ADMINISTRATOR:
      notificationType = NotificationType.SYSTEM_CONFIG_CHANGE;
      priority = 'high';
      break;
    case UserRole.QUALITY_CONTROL_OFFICER:
      notificationType = NotificationType.PROJECT_STATUS_CHANGED;
      priority = 'normal';
      break;
    case UserRole.DISPOSITION_CONSULTANT:
      notificationType = NotificationType.DEVIATION_DETECTED;
      priority = 'high';
      break;
    default:
      notificationType = NotificationType.SYSTEM_ANNOUNCEMENT;
      priority = 'low';
  }

  await this.notificationService.create({
    userId,
    type: notificationType,
    category: NotificationCategory.SYSTEM,
    priority,
    title: `Role-Specific Notification`,
    message: event,
  });
}
```

### **Pattern 3: Priority-Based Email Notifications**

```typescript
async sendNotificationWithEmailControl(
  userId: string,
  priority: NotificationPriority
): Promise<void> {
  // Create notification - email will be sent automatically based on user's preferences
  await this.notificationService.create({
    userId,
    type: NotificationType.PROJECT_DEADLINE_APPROACHING_24H,
    category: NotificationCategory.PROJECT_LIFECYCLE,
    priority, // User's email preferences determine if email is sent
    title: 'Project Deadline Approaching',
    message: 'Your project deadline is in 24 hours',
    actionUrl: '/projects/123',
  });

  // The system automatically:
  // 1. Checks if user has email enabled: preferences.channels.email.enabled === true
  // 2. Checks if this priority is in user's email preferences: preferences.channels.email.priorities.includes(priority)
  // 3. Sends email ONLY if both conditions are met
}

// Example: User configured to receive emails for 'urgent' and 'high' only
// ✅ priority='urgent' → Email SENT
// ✅ priority='high' → Email SENT
// ❌ priority='normal' → Email NOT sent (only in-app)
// ❌ priority='low' → Email NOT sent (only in-app)
```

### **Pattern 4: Notification with Custom Metadata**

```typescript
async notifyDeviation(deviationId: string, consultantId: string): Promise<void> {
  const deviation = await this.deviationRepository.findOne(deviationId);

  await this.notificationService.create({
    userId: consultantId,
    type: NotificationType.DEVIATION_DETECTED,
    category: NotificationCategory.DEVIATION_COMPLIANCE,
    priority: 'urgent',
    title: '🚨 Quality Deviation Detected',
    message: `Deviation ${deviation.code} requires immediate attention`,
    metadata: {
      deviationId: deviation.id,
      deviationCode: deviation.code,
      deviationType: deviation.type,
      severity: deviation.severity,
      productId: deviation.productId,
      productName: deviation.product.name,
      lotNumber: deviation.lotNumber,
      detectedAt: deviation.detectedAt,
      detectedBy: deviation.detectedBy,

      // Custom action buttons for frontend
      actions: [
        { label: 'Investigate', action: 'investigate', url: `/deviations/${deviationId}/investigate` },
        { label: 'Escalate', action: 'escalate', url: `/deviations/${deviationId}/escalate` },
      ],

      // Impact assessment
      impact: {
        affectedLots: deviation.affectedLots,
        affectedQuantity: deviation.affectedQuantity,
        riskLevel: deviation.riskLevel,
      },
    },
    actionUrl: `/deviations/${deviationId}`,
    relatedEntityId: deviationId,
    relatedEntityType: 'deviation',
  });
}
```

---

## 💡 Best Practices

### **✅ DO:**

1. **Use Appropriate Priority**

    ```typescript
    // Urgent: Security, out-of-spec, critical failures
    priority: 'urgent';

    // High: Approvals, deadlines, important updates
    priority: 'high';

    // Normal: Regular tasks, assignments
    priority: 'normal';

    // Low: FYI, non-urgent information
    priority: 'low';
    ```

2. **Provide Rich Metadata**

    ```typescript
    metadata: {
      projectId: '123',
      projectName: 'Project X',
      lotNumber: 'LOT-456',
      affectedProducts: ['Product A', 'Product B'],
      // ... all relevant context
    }
    ```

3. **Include Action URLs**

    ```typescript
    actionUrl: '/projects/123/verify'; // ← Direct link to action
    ```

4. **Set Related Entity**

    ```typescript
    relatedEntityId: projectId,
    relatedEntityType: 'project'  // For grouping and context
    ```

5. **Use Descriptive Titles and Messages**
    ```typescript
    title: 'New Project Assigned',  // Short, clear
    message: 'You have been assigned to project "Project X" as QCO'  // Detailed
    ```

### **❌ DON'T:**

1. **Don't Create Notifications in Loops**

    ```typescript
    // ❌ BAD:
    for (const user of users) {
      await this.notificationService.create({ userId: user.id, ... });
    }

    // ✅ GOOD:
    const promises = users.map(user =>
      this.notificationService.create({ userId: user.id, ... })
    );
    await Promise.all(promises);
    ```

2. **Don't Ignore Errors**

    ```typescript
    // ❌ BAD:
    this.notificationService.create(...); // Fire and forget

    // ✅ GOOD:
    await this.notificationService.create(...).catch(error => {
      this.logger.error('Failed to create notification', error);
    });
    ```

3. **Don't Create Too Many Notifications**

    ```typescript
    // ❌ BAD: Notification for every minor update

    // ✅ GOOD: Batch updates or only notify on significant changes
    ```

4. **Don't Use Generic Messages**

    ```typescript
    // ❌ BAD:
    message: 'Something happened';

    // ✅ GOOD:
    message: 'Test results for Product X (Lot: 123) are out of specification';
    ```

---

## 🔄 Event-Driven Alternative (Optional)

For less critical notifications, you can use EventEmitter2:

```typescript
// In your service
import { EventEmitter2 } from '@nestjs/event-emitter';

constructor(private readonly eventEmitter: EventEmitter2) {}

async someAction(): Promise<void> {
  // ... do something ...

  // Emit event (non-blocking, fire-and-forget)
  this.eventEmitter.emit('notification.create', {
    userId: 'user-id',
    type: NotificationType.TASK_STATUS_UPDATED,
    category: NotificationCategory.TASK_MANAGEMENT,
    priority: 'low',
    title: 'Task Updated',
    message: 'Task status changed to In Progress',
  });
}
```

The `NotificationService` already listens for `notification.create` events and will handle them automatically.

---

## 🎨 Frontend Integration (Angular)

### **Connect to WebSocket**

```typescript
// notifications-websocket.service.ts
import { Injectable, signal } from '@angular/core';
import { io, Socket } from 'socket.io-client';
import { AuthService } from '@/app/core/services/auth.service';
import { Notification } from '@/app/shared/interfaces/notification.interface';

@Injectable({ providedIn: 'root' })
export class NotificationsWebSocketService {
    private socket: Socket | null = null;

    notifications = signal<Notification[]>([]);
    unreadCount = signal<number>(0);
    connectionState = signal<'connected' | 'disconnected' | 'reconnecting'>('disconnected');

    constructor(private authService: AuthService) {
        this.connect();
    }

    connect(): void {
        const token = this.authService.getAccessToken();

        this.socket = io('http://localhost:3001', {
            path: '/notifications/socket',
            auth: { token },
            reconnection: true,
            reconnectionDelay: 1000,
            reconnectionAttempts: Infinity,
        });

        this.socket.on('connect', () => {
            this.connectionState.set('connected');
        });

        this.socket.on('disconnect', () => {
            this.connectionState.set('disconnected');
        });

        // New notification received
        this.socket.on('notification', (notification: Notification) => {
            this.notifications.update((prev) => [notification, ...prev]);
            this.unreadCount.update((count) => count + 1);
        });

        // Unread count updated
        this.socket.on('unread_count', (data: { count: number }) => {
            this.unreadCount.set(data.count);
        });

        // Notification marked as read
        this.socket.on('notification:read', (data) => {
            this.notifications.update((prev) =>
                prev.map((n) => (n.id === data.notificationId ? { ...n, isRead: true } : n)),
            );
            this.unreadCount.set(data.unreadCount);
        });

        // Notification deleted
        this.socket.on('notification:deleted', (data) => {
            this.notifications.update((prev) => prev.filter((n) => n.id !== data.notificationId));
            this.unreadCount.set(data.unreadCount);
        });
    }

    markAsRead(notificationId: string): void {
        this.socket?.emit('mark_read', { notificationId });
    }

    markAllAsRead(): void {
        this.socket?.emit('mark_all_read');
    }

    deleteNotification(notificationId: string): void {
        this.socket?.emit('delete', { notificationId });
    }
}
```

---

## 📞 Support

### **If You Get Stuck**:

1. **Check Logs**:

    ```bash
    docker logs qc-backend-dev | grep -i notification
    ```

2. **Check Database**:

    ```bash
    docker exec -it qc-postgres psql -U postgres -d qc -c "SELECT COUNT(*) FROM notifications;"
    ```

3. **Check SQS Console**:
    - AWS Console → SQS → dev-qc-notifications.fifo
    - Check messages available, in flight, and in DLQ

4. **Test Individual Components**:
    - REST API → Use Swagger
    - WebSocket → Use browser console
    - SQS → Check AWS console

---

## 🎉 You're All Set!

The notification system is ready to use. Just:

1. Install dependencies
2. Add environment variables
3. Run migration
4. Start using `NotificationService.create()` in your features

**Every notification you create will automatically**:

- ✅ Save to database
- ✅ Queue to SQS
- ✅ Deliver via WebSocket (real-time)
- ✅ Send email (if priority warrants)
- ✅ Send SMS (if urgent)

Happy coding! 🎊
