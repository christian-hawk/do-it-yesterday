import { Component, inject, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Notification, NotificationType } from '@/app/shared/interfaces/notification.interface';
import { NotificationsService } from '@/app/core/services/notifications.service';
import { ButtonModule } from 'primeng/button';
import { RippleModule } from 'primeng/ripple';
import { BadgeModule } from 'primeng/badge';

@Component({
    selector: 'qc-notification-detail',
    standalone: true,
    imports: [CommonModule, ButtonModule, RippleModule, BadgeModule],
    template: `
        <div class="notification-detail-overlay" [class.visible]="isVisible" (click)="closeDetail()">
            <div class="notification-detail-panel" (click)="$event.stopPropagation()" [class.visible]="isVisible">
                @if (notification) {
                    <!-- Professional Header -->
                    <div class="detail-header">
                        <div class="header-top">
                            <button
                                class="close-btn"
                                (click)="closeDetail()"
                                aria-label="Close notification detail"
                            >
                                <i class="pi pi-times"></i>
                            </button>
                        </div>
                        
                        <div class="header-content">
                            <div 
                                class="notification-icon"
                                [attr.data-priority]="notification.priority"
                            >
                                <i [ngClass]="['pi', getNotificationIcon(notification.type).split(' ')[1]]"></i>
                            </div>
                            
                            <div class="header-info">
                                <h2 class="notification-title">{{ notification.title }}</h2>
                                <div class="header-meta">
                                    <span class="priority-badge" [attr.data-priority]="notification.priority">
                                        {{ getPriorityLabel(notification.priority) }}
                                    </span>
                                    <span class="meta-divider">•</span>
                                    <span class="timestamp">
                                        <i class="pi pi-clock"></i>
                                        {{ getFullTimestamp(notification.createdAt) }}
                                    </span>
                                    @if (!notification.isRead) {
                                        <span class="meta-divider">•</span>
                                        <span class="unread-badge">Unread</span>
                                    }
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Content -->
                    <div class="detail-content">
                        <div class="content-section">
                            <h3 class="section-title">Message</h3>
                            <p class="message-text">{{ notification.message }}</p>
                        </div>

                        <div class="content-section">
                            <h3 class="section-title">Details</h3>
                            <div class="details-grid">
                                <div class="detail-item">
                                    <span class="detail-label">Priority</span>
                                    <span class="detail-value font-semibold">{{ notification.priority.toUpperCase() }}</span>
                                </div>
                                <div class="detail-item">
                                    <span class="detail-label">Type</span>
                                    <span class="detail-value">{{ getTypeLabel(notification.type) }}</span>
                                </div>
                                <div class="detail-item">
                                    <span class="detail-label">Status</span>
                                    <span class="detail-value">{{ notification.isRead ? 'Read' : 'Unread' }}</span>
                                </div>
                                <div class="detail-item">
                                    <span class="detail-label">Received</span>
                                    <span class="detail-value">{{ getTimeAgo(notification.createdAt) }}</span>
                                </div>
                                @if (notification.readAt) {
                                    <div class="detail-item">
                                        <span class="detail-label">Read At</span>
                                        <span class="detail-value">{{ getFullTimestamp(notification.readAt) }}</span>
                                    </div>
                                }
                            </div>
                        </div>
                    </div>

                    <!-- Professional Footer Actions -->
                    <div class="detail-footer">
                        <div class="footer-actions">
                            <button class="action-btn danger" (click)="deleteNotification()">
                                <i class="pi pi-trash"></i>
                                <span>Delete</span>
                            </button>
                        </div>
                    </div>
                }
            </div>
        </div>
    `,
    styles: [
        `
            /* Professional Overlay */
            .notification-detail-overlay {
                position: fixed;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background: rgba(15, 23, 42, 0.4);
                backdrop-filter: blur(8px);
                z-index: 9999;
                display: flex;
                align-items: center;
                justify-content: flex-end;
                opacity: 0;
                pointer-events: none;
                transition: opacity 0.3s cubic-bezier(0.4, 0, 0.2, 1);
            }

            .notification-detail-overlay.visible {
                opacity: 1;
                pointer-events: all;
            }

            /* Professional Panel */
            .notification-detail-panel {
                width: 540px;
                max-width: 90vw;
                height: 100vh;
                background: white;
                box-shadow: -8px 0 32px rgba(0, 0, 0, 0.12);
                transform: translateX(100%);
                transition: transform 0.4s cubic-bezier(0.4, 0, 0.2, 1);
                display: flex;
                flex-direction: column;
                overflow: hidden;
            }

            .notification-detail-panel.visible {
                transform: translateX(0);
            }

            /* Professional Header */
            .detail-header {
                background: white;
                border-bottom: 1px solid #f1f5f9;
            }

            .header-top {
                padding: 1.25rem 1.75rem 0;
                display: flex;
                justify-content: flex-end;
            }

            .close-btn {
                width: 36px;
                height: 36px;
                border-radius: 8px;
                border: 1px solid #e2e8f0;
                background: white;
                color: #64748b;
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: center;
                transition: all 0.2s;
                font-size: 1.125rem;
            }

            .close-btn:hover {
                background: #f8fafc;
                border-color: #cbd5e1;
                color: #0f172a;
                transform: scale(1.05);
            }

            .header-content {
                padding: 1rem 1.75rem 1.75rem;
                display: flex;
                gap: 1.25rem;
                align-items: flex-start;
            }

            .notification-icon {
                width: 56px;
                height: 56px;
                border-radius: 14px;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 1.75rem;
                flex-shrink: 0;
                transition: transform 0.3s;
            }

            .notification-icon[data-priority="urgent"] {
                background: linear-gradient(135deg, #fee2e2, #fecaca);
                color: #dc2626;
                box-shadow: 0 4px 12px rgba(239, 68, 68, 0.2);
            }

            .notification-icon[data-priority="high"] {
                background: linear-gradient(135deg, #fef3c7, #fde68a);
                color: #d97706;
                box-shadow: 0 4px 12px rgba(245, 158, 11, 0.2);
            }

            .notification-icon[data-priority="normal"] {
                background: linear-gradient(135deg, #ecfccb, #d9f99d);
                color: #65a30d;
                box-shadow: 0 4px 12px rgba(132, 204, 22, 0.2);
            }

            .notification-icon[data-priority="low"] {
                background: linear-gradient(135deg, #e0e7ff, #c7d2fe);
                color: #6366f1;
                box-shadow: 0 4px 12px rgba(99, 102, 241, 0.2);
            }

            .header-info {
                flex: 1;
                min-width: 0;
            }

            .notification-title {
                font-size: 1.375rem;
                font-weight: 700;
                color: #0f172a;
                margin: 0 0 0.75rem 0;
                line-height: 1.3;
            }

            .header-meta {
                display: flex;
                align-items: center;
                gap: 0.625rem;
                flex-wrap: wrap;
                font-size: 0.8125rem;
            }

            .priority-badge {
                padding: 0.3125rem 0.75rem;
                border-radius: 6px;
                font-weight: 700;
                text-transform: uppercase;
                letter-spacing: 0.025em;
                font-size: 0.6875rem;
            }

            .priority-badge[data-priority="urgent"] {
                background: #fee2e2;
                color: #dc2626;
            }

            .priority-badge[data-priority="high"] {
                background: #fef3c7;
                color: #d97706;
            }

            .priority-badge[data-priority="normal"] {
                background: #ecfccb;
                color: #65a30d;
            }

            .priority-badge[data-priority="low"] {
                background: #e0e7ff;
                color: #6366f1;
            }

            .meta-divider {
                color: #cbd5e1;
            }

            .timestamp {
                color: #64748b;
                display: flex;
                align-items: center;
                gap: 0.375rem;
            }

            .timestamp i {
                font-size: 0.75rem;
            }

            .unread-badge {
                padding: 0.25rem 0.625rem;
                background: #dbeafe;
                color: #2563eb;
                border-radius: 6px;
                font-weight: 600;
                font-size: 0.6875rem;
            }

            /* Professional Content */
            .detail-content {
                flex: 1;
                overflow-y: auto;
                padding: 1.5rem 1.75rem;
                background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
            }

            .content-section {
                background: white;
                border: 1px solid #e2e8f0;
                border-radius: 12px;
                padding: 1.5rem;
                margin-bottom: 1.25rem;
                box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
                transition: all 0.2s;
            }

            .content-section:hover {
                box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
            }

            .content-section:last-child {
                margin-bottom: 0;
            }

            .section-title {
                margin: 0 0 1rem 0;
                font-size: 0.8125rem;
                font-weight: 700;
                color: #475569;
                text-transform: uppercase;
                letter-spacing: 0.05em;
                display: flex;
                align-items: center;
                gap: 0.5rem;
            }

            .section-title::before {
                content: '';
                width: 3px;
                height: 14px;
                background: linear-gradient(180deg, #84cc16, #65a30d);
                border-radius: 2px;
            }

            .message-text {
                margin: 0;
                font-size: 0.9375rem;
                line-height: 1.6;
                color: #475569;
            }

            /* Professional Action Card */
            .action-card {
                width: 100%;
                display: flex;
                align-items: center;
                gap: 1rem;
                padding: 1rem;
                background: linear-gradient(135deg, #f8fafc, #f1f5f9);
                border: 1px solid #e2e8f0;
                border-radius: 10px;
                cursor: pointer;
                transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
            }

            .action-card:hover {
                background: white;
                border-color: #cbd5e1;
                transform: translateY(-2px);
                box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
            }

            .action-card .w-10 {
                width: 40px;
                height: 40px;
                background: linear-gradient(135deg, #ecfccb, #d9f99d);
                border-radius: 10px;
                display: flex;
                align-items: center;
                justify-content: center;
                color: #65a30d;
            }

            /* Professional Details Grid */
            .details-grid {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
                gap: 1rem;
            }

            .detail-item {
                display: flex;
                flex-direction: column;
                gap: 0.5rem;
                padding: 0.75rem;
                background: #f8fafc;
                border-radius: 8px;
                transition: all 0.2s;
            }

            .detail-item:hover {
                background: #f1f5f9;
            }

            .detail-label {
                font-size: 0.6875rem;
                color: #64748b;
                text-transform: uppercase;
                letter-spacing: 0.05em;
                font-weight: 700;
            }

            .detail-value {
                font-size: 0.9375rem;
                color: #0f172a;
                font-weight: 500;
            }

            /* Professional Footer */
            .detail-footer {
                padding: 1.5rem 1.75rem;
                background: white;
                border-top: 1px solid #e2e8f0;
                box-shadow: 0 -2px 8px rgba(0, 0, 0, 0.02);
            }

            .footer-actions {
                display: flex;
                gap: 0.75rem;
                flex-wrap: wrap;
            }

            .action-btn {
                flex: 1;
                min-width: 140px;
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 0.5rem;
                padding: 0.875rem 1.25rem;
                border-radius: 10px;
                border: 1px solid #e2e8f0;
                background: white;
                color: #475569;
                font-size: 0.9375rem;
                font-weight: 600;
                cursor: pointer;
                transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
            }

            .action-btn:hover {
                transform: translateY(-2px);
            }

            .action-btn.success {
                background: linear-gradient(135deg, #d1fae5, #a7f3d0);
                border-color: #86efac;
                color: #047857;
                box-shadow: 0 2px 8px rgba(16, 185, 129, 0.2);
            }

            .action-btn.success:hover {
                background: linear-gradient(135deg, #a7f3d0, #6ee7b7);
                box-shadow: 0 4px 12px rgba(16, 185, 129, 0.3);
            }

            .action-btn.primary {
                background: linear-gradient(135deg, #0f172a, #1e293b);
                border-color: #1e293b;
                color: white;
                box-shadow: 0 2px 8px rgba(15, 23, 42, 0.2);
            }

            .action-btn.primary:hover {
                background: linear-gradient(135deg, #1e293b, #334155);
                box-shadow: 0 4px 12px rgba(15, 23, 42, 0.3);
            }

            .action-btn.danger {
                background: white;
                border-color: #fca5a5;
                color: #dc2626;
            }

            .action-btn.danger:hover {
                background: #fef2f2;
                border-color: #f87171;
                box-shadow: 0 4px 12px rgba(239, 68, 68, 0.15);
            }

            .action-btn i {
                font-size: 0.875rem;
            }

            /* Responsive */
            @media (max-width: 768px) {
                .notification-detail-panel {
                    width: 100vw;
                    max-width: 100vw;
                }

                .header-top,
                .header-content,
                .detail-content,
                .detail-footer {
                    padding-left: 1.25rem;
                    padding-right: 1.25rem;
                }

                .details-grid {
                    grid-template-columns: 1fr;
                }

                .footer-actions {
                    flex-direction: column;
                }

                .action-btn {
                    width: 100%;
                    min-width: unset;
                }
            }
        `,
    ],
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
        const iconMap: Record<string, string> = {
            DOCUMENT_UPLOAD: 'pi pi-upload',
            DOCUMENT_APPROVED: 'pi pi-check-circle',
            DOCUMENT_REJECTED: 'pi pi-times-circle',
            CLIENT_ACCESS_GRANTED: 'pi pi-key',
            CONSULTANT_ASSIGNED: 'pi pi-user-plus',
            DISPOSITION_CREATED: 'pi pi-exclamation-triangle',
            DISPOSITION_FINISHED: 'pi pi-check-square',
            DISPOSITION_UPDATED: 'pi pi-pencil',
            TEMPLATE_INGESTED: 'pi pi-file-plus',
            TEMPLATE_UPDATED: 'pi pi-file-edit',
            WAREHOUSE_ALERT: 'pi pi-warehouse',
            LAB_ALERT: 'pi pi-shield',
            BATCH_RELEASED: 'pi pi-check',
            BATCH_REJECTED: 'pi pi-ban',
            PRODUCT_UPDATED: 'pi pi-box',
            DEVIATION_CREATED: 'pi pi-flag',
            CHANGE_CONTROL_CREATED: 'pi pi-cog',
            SYSTEM_ANNOUNCEMENT: 'pi pi-megaphone',
            TASK_ASSIGNED: 'pi pi-clipboard',
            MENTION: 'pi pi-at',
        };

        return iconMap[type] || 'pi pi-bell';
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
        return priority.toUpperCase();
    }

    getPrioritySeverity(priority: string): 'success' | 'info' | 'warn' | 'danger' {
        const severityMap: Record<string, 'success' | 'info' | 'warn' | 'danger'> = {
            low: 'info',
            normal: 'success',
            high: 'warn',
            urgent: 'danger',
        };
        return severityMap[priority] || 'info';
    }

    getTypeLabel(type: NotificationType): string {
        return type.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
    }

    getTimeAgo(date: Date): string {
        const now = new Date();
        const seconds = Math.floor((now.getTime() - new Date(date).getTime()) / 1000);

        if (seconds < 60) return 'Just now';
        if (seconds < 3600) return `${Math.floor(seconds / 60)} minutes ago`;
        if (seconds < 86400) return `${Math.floor(seconds / 3600)} hours ago`;
        if (seconds < 604800) return `${Math.floor(seconds / 86400)} days ago`;
        return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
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




