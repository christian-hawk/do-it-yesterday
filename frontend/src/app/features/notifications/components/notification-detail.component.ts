import { Component, inject, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Notification, NotificationType } from '@/app/shared/interfaces/notification.interface';
import { NotificationHelpers } from '@/app/shared/utils';
import { NotificationsService } from '@/app/core/services/notifications.service';
import { ButtonModule } from 'primeng/button';
import { RippleModule } from 'primeng/ripple';
import { BadgeModule } from 'primeng/badge';

@Component({
    selector: 'qc-notification-detail',
    standalone: true,
    imports: [CommonModule, ButtonModule, RippleModule, BadgeModule],
    templateUrl: './notification-detail.component.html',
    styleUrl: './notification-detail.component.css',
})
export class NotificationDetailComponent {
    private notificationsService = inject(NotificationsService);
    private router = inject(Router);

    @Input() notification: Notification | null = null;
    @Input() isVisible = false;
    @Output() close = new EventEmitter<void>();
    @Output() notificationUpdated = new EventEmitter<void>();

    closeDetail(): void {
        this.close.emit();
    }

    markAsRead(): void {
        if (this.notification && !this.notification.isRead) {
            this.notificationsService.markAsRead(this.notification.id).subscribe(() => {
                this.notificationUpdated.emit();
            });
        }
    }

    deleteNotification(): void {
        if (this.notification) {
            this.notificationsService.deleteNotification(this.notification.id).subscribe(() => {
                this.notificationUpdated.emit();
                this.closeDetail();
            });
        }
    }

    navigateToAction(): void {
        if (this.notification?.actionUrl) {
            this.router.navigate([this.notification.actionUrl]);
            this.closeDetail();
        }
    }

    getNotificationIcon(type: NotificationType): string {
        return NotificationHelpers.getNotificationIcon(type);
    }

    getIconClasses(notification: Notification): string {
        const iconClass = this.getNotificationIcon(notification.type);
        const colorClass = {
            urgent: 'text-red-600',
            high: 'text-orange-600',
            normal: 'text-lime-600',
            low: 'text-gray-600',
        }[notification.priority] || 'text-gray-600';
        
        return `${iconClass} text-2xl ${colorClass}`;
    }

    getPriorityLabel(priority: string): string {
        return NotificationHelpers.getPriorityLabel(priority);
    }

    getPrioritySeverity(priority: string): 'success' | 'info' | 'warn' | 'danger' {
        // Map to PrimeNG's badge severity values
        const severity = NotificationHelpers.getPrioritySeverity(priority);
        const severityMap: Record<string, 'success' | 'info' | 'warn' | 'danger'> = {
            danger: 'danger',
            warning: 'warn',
            info: 'info',
            success: 'success',
            secondary: 'info',
        };
        return severityMap[severity] || 'info';
    }

    getTypeLabel(type: NotificationType): string {
        return NotificationHelpers.getTypeLabel(type);
    }

    getTimeAgo(date: Date): string {
        return NotificationHelpers.getTimeAgo(date);
    }

    getFullTimestamp(date: Date): string {
        return new Date(date).toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    }
}
