import { Component, inject, OnInit, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { NotificationsService } from '@/app/core/services/notifications.service';
import { Notification, NotificationType } from '@/app/shared/interfaces/notification.interface';
import { ButtonModule } from 'primeng/button';
import { DropdownModule } from 'primeng/dropdown';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { NotificationDetailComponent } from './notification-detail.component';
import { HeaderComponent } from '@/app/shared/components';

interface FilterOption {
    label: string;
    value: string;
}

@Component({
    selector: 'qc-notifications',
    standalone: true,
    imports: [CommonModule, FormsModule, ButtonModule, DropdownModule, TagModule, TooltipModule, ConfirmDialogModule, NotificationDetailComponent, HeaderComponent],
    providers: [ConfirmationService],
    template: `
        <!-- Header matching app style -->
        <qc-header title="Notifications">
            <div class="flex gap-3">
                @if (unreadCount() > 0) {
                    <p-button 
                        label="Mark All Read" 
                        icon="pi pi-check" 
                        severity="success" 
                        size="small"
                        (click)="markAllAsRead()" 
                    />
                }
                <p-button
                    label="Clear All"
                    icon="pi pi-trash"
                    severity="secondary"
                    [outlined]="true"
                    size="small"
                    (click)="confirmClearAll($event)"
                    [disabled]="allNotifications.length === 0"
                />
            </div>
        </qc-header>

        <!-- Content with app's padding style -->
        <div class="p-10">
            <!-- Stats Cards - Simplified -->
            <div class="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                <div class="border-1 border-neutral-150 rounded-lg p-6 bg-white shadow-qc">
                    <div class="flex items-center gap-4">
                        <div class="w-12 h-12 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0">
                            <i class="pi pi-bell text-2xl text-gray-600"></i>
                        </div>
                        <div>
                            <div class="text-sm opacity-50 mb-1">Total Notifications</div>
                            <div class="text-2xl font-bold">{{ allNotifications.length }}</div>
                        </div>
                    </div>
                </div>

                <div class="border-1 border-neutral-150 rounded-lg p-6 bg-white shadow-qc">
                    <div class="flex items-center gap-4">
                        <div class="w-12 h-12 rounded-lg bg-lime-100 flex items-center justify-center flex-shrink-0">
                            <i class="pi pi-envelope text-2xl text-lime-600"></i>
                        </div>
                        <div>
                            <div class="text-sm opacity-50 mb-1">Unread</div>
                            <div class="text-2xl font-bold">{{ unreadCount() }}</div>
                        </div>
                    </div>
                </div>

                <div class="border-1 border-neutral-150 rounded-lg p-6 bg-white shadow-qc">
                    <div class="flex items-center gap-4">
                        <div class="w-12 h-12 rounded-lg bg-red-100 flex items-center justify-center flex-shrink-0">
                            <i class="pi pi-exclamation-triangle text-2xl text-red-500"></i>
                        </div>
                        <div>
                            <div class="text-sm opacity-50 mb-1">Urgent</div>
                            <div class="text-2xl font-bold">{{ urgentCount }}</div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Main Card -->
            <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc bg-white">
                <!-- Filters -->
                <div class="p-6 border-b-1 border-neutral-150">
                    <div class="flex justify-between items-center gap-4 flex-wrap">
                        <div class="flex gap-3 flex-wrap">
                            <p-dropdown
                                [(ngModel)]="selectedFilter"
                                [options]="filterOptions"
                                optionLabel="label"
                                optionValue="value"
                                placeholder="Filter by status"
                                (onChange)="applyFilter()"
                                [style]="{ 'min-width': '180px' }"
                            />

                            <p-dropdown
                                [(ngModel)]="selectedType"
                                [options]="typeOptions"
                                optionLabel="label"
                                optionValue="value"
                                placeholder="Filter by type"
                                (onChange)="applyFilter()"
                                [style]="{ 'min-width': '180px' }"
                            />
                        </div>

                        <div class="text-sm opacity-50">
                            Showing <strong>{{ filteredNotifications.length }}</strong> of
                            <strong>{{ allNotifications.length }}</strong>
                        </div>
                    </div>
                </div>

                <!-- Notifications List -->
                <div>
                    @if (filteredNotifications.length === 0) {
                        <div class="text-center py-16 px-4">
                            <i class="pi pi-inbox text-6xl text-gray-300 mb-4"></i>
                            <h3 class="text-xl font-semibold mb-2 opacity-70">No notifications found</h3>
                            <p class="opacity-50">
                                @if (selectedFilter !== 'all' || selectedType !== 'all') {
                                    Try adjusting your filters
                                } @else {
                                    You're all caught up!
                                }
                            </p>
                        </div>
                    } @else {
                        @for (notification of filteredNotifications; track notification.id) {
                            <div
                                class="notification-item flex items-start gap-4 p-5 border-b-1 border-neutral-150 cursor-pointer transition-all duration-200 hover:bg-gray-50"
                                [class.bg-blue-50]="!notification.isRead"
                                (click)="handleNotificationClick(notification)"
                            >
                                <!-- Icon -->
                                <div
                                    class="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
                                    [ngClass]="{
                                        'bg-red-100': notification.priority === 'urgent',
                                        'bg-orange-100': notification.priority === 'high',
                                        'bg-lime-100': notification.priority === 'normal',
                                        'bg-gray-100': notification.priority === 'low'
                                    }"
                                >
                                    <i 
                                        [ngClass]="['pi', getNotificationIcon(notification.type).split(' ')[1], 'text-lg']"
                                        [class.text-red-600]="notification.priority === 'urgent'"
                                        [class.text-orange-600]="notification.priority === 'high'"
                                        [class.text-lime-600]="notification.priority === 'normal'"
                                        [class.text-gray-600]="notification.priority === 'low'"
                                    ></i>
                                </div>

                                <!-- Content -->
                                <div class="flex-1 min-w-0">
                                    <div class="flex items-start justify-between gap-4 mb-1">
                                        <div class="flex items-center gap-2">
                                            <h4 class="font-semibold">{{ notification.title }}</h4>
                                            @if (!notification.isRead) {
                                                <span class="w-2 h-2 rounded-full bg-blue-500"></span>
                                            }
                                        </div>
                                        <p-tag
                                            [value]="getPriorityLabel(notification.priority)"
                                            [severity]="getPrioritySeverity(notification.priority)"
                                            [style]="{ 'font-size': '0.75rem' }"
                                        />
                                    </div>

                                    <p class="text-sm opacity-70 mb-2 line-clamp-2">{{ notification.message }}</p>

                                    <div class="flex items-center gap-4 text-xs opacity-50">
                                        <span class="flex items-center gap-1">
                                            <i class="pi pi-clock"></i>
                                            {{ getTimeAgo(notification.createdAt) }}
                                        </span>
                                        <span class="flex items-center gap-1">
                                            <i class="pi pi-tag"></i>
                                            {{ getTypeLabel(notification.type) }}
                                        </span>
                                    </div>
                                </div>

                                <!-- Actions -->
                                <div class="flex gap-2">
                                    @if (!notification.isRead) {
                                        <p-button
                                            icon="pi pi-check"
                                            [text]="true"
                                            severity="success"
                                            size="small"
                                            (click)="markAsRead(notification, $event)"
                                            [pTooltip]="'Mark as read'"
                                        />
                                    }
                                    <p-button
                                        icon="pi pi-trash"
                                        [text]="true"
                                        severity="danger"
                                        size="small"
                                        (click)="deleteNotification(notification, $event)"
                                        [pTooltip]="'Delete'"
                                    />
                                </div>
                            </div>
                        }
                    }
                </div>
            </div>
        </div>

        <!-- Confirmation Dialog -->
        <p-confirmDialog />

        <!-- Notification Detail Panel -->
        <qc-notification-detail
            [notification]="selectedNotification"
            [isVisible]="isDetailVisible"
            (close)="closeDetail()"
            (notificationUpdated)="onNotificationUpdated()"
        />
    `,
    styles: [
        `
            .line-clamp-2 {
                display: -webkit-box;
                -webkit-line-clamp: 2;
                -webkit-box-orient: vertical;
                overflow: hidden;
            }

            .notification-item:last-child {
                border-bottom: none;
            }
        `,
    ],
})
export class NotificationsComponent implements OnInit {
    private notificationsService = inject(NotificationsService);
    private router = inject(Router);
    private confirmationService = inject(ConfirmationService);
    private destroyRef = inject(DestroyRef);

    unreadCount = this.notificationsService.unreadCount;
    allNotifications: Notification[] = [];
    filteredNotifications: Notification[] = [];
    urgentCount = 0;

    selectedFilter = 'all';
    selectedType = 'all';

    selectedNotification: Notification | null = null;
    isDetailVisible = false;

    filterOptions: FilterOption[] = [
        { label: 'All Notifications', value: 'all' },
        { label: 'Unread Only', value: 'unread' },
        { label: 'Read Only', value: 'read' },
    ];

    typeOptions: FilterOption[] = [
        { label: 'All Types', value: 'all' },
        { label: 'Documents', value: 'document' },
        { label: 'Dispositions', value: 'disposition' },
        { label: 'Client Access', value: 'access' },
        { label: 'Templates', value: 'template' },
        { label: 'Batches', value: 'batch' },
        { label: 'System', value: 'system' },
    ];

    ngOnInit(): void {
        this.loadNotifications();
    }

    loadNotifications(): void {
        this.notificationsService
            .getNotifications()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe((notifications: Notification[]) => {
                this.allNotifications = notifications;
                this.urgentCount = notifications.filter((n: Notification) => n.priority === 'urgent' && !n.isRead).length;
                this.applyFilter();
            });
    }

    applyFilter(): void {
        let filtered = [...this.allNotifications];

        if (this.selectedFilter === 'unread') {
            filtered = filtered.filter((n) => !n.isRead);
        } else if (this.selectedFilter === 'read') {
            filtered = filtered.filter((n) => n.isRead);
        }

        if (this.selectedType !== 'all') {
            filtered = filtered.filter((n) => this.matchesTypeFilter(n.type, this.selectedType));
        }

        this.filteredNotifications = filtered;
    }

    matchesTypeFilter(type: NotificationType, filter: string): boolean {
        const typeMap: Record<string, NotificationType[]> = {
            document: [NotificationType.DOCUMENT_UPLOAD, NotificationType.DOCUMENT_APPROVED, NotificationType.DOCUMENT_REJECTED],
            disposition: [NotificationType.DISPOSITION_CREATED, NotificationType.DISPOSITION_FINISHED, NotificationType.DISPOSITION_UPDATED],
            access: [NotificationType.CLIENT_ACCESS_GRANTED, NotificationType.CONSULTANT_ASSIGNED],
            template: [NotificationType.TEMPLATE_INGESTED, NotificationType.TEMPLATE_UPDATED],
            batch: [NotificationType.BATCH_RELEASED, NotificationType.BATCH_REJECTED],
            system: [NotificationType.SYSTEM_ANNOUNCEMENT, NotificationType.TASK_ASSIGNED, NotificationType.MENTION],
        };

        return typeMap[filter]?.includes(type) || false;
    }

    markAllAsRead(): void {
        this.notificationsService.markAllAsRead().subscribe(() => {
            this.loadNotifications();
        });
    }

    markAsRead(notification: Notification, event: Event): void {
        event.stopPropagation();
        this.notificationsService.markAsRead(notification.id).subscribe(() => {
            this.loadNotifications();
        });
    }

    deleteNotification(notification: Notification, event: Event): void {
        event.stopPropagation();
        this.confirmationService.confirm({
            target: event.target as EventTarget,
            message: 'Are you sure you want to delete this notification?',
            icon: 'pi pi-exclamation-triangle',
            accept: () => {
                this.notificationsService.deleteNotification(notification.id).subscribe(() => {
                    this.loadNotifications();
                });
            },
        });
    }

    confirmClearAll(event: Event): void {
        this.confirmationService.confirm({
            target: event.target as EventTarget,
            message: 'Are you sure you want to delete all notifications? This action cannot be undone.',
            icon: 'pi pi-exclamation-triangle',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.allNotifications.forEach((n) => {
                    this.notificationsService.deleteNotification(n.id).subscribe();
                });
                this.loadNotifications();
            },
        });
    }

    handleNotificationClick(notification: Notification): void {
        this.selectedNotification = notification;
        this.isDetailVisible = true;
    }

    closeDetail(): void {
        this.isDetailVisible = false;
        setTimeout(() => {
            this.selectedNotification = null;
        }, 400);
    }

    onNotificationUpdated(): void {
        this.loadNotifications();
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
        
        return `${iconClass} text-lg ${colorClass}`;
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
        if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
        if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
        if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
        return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
}

