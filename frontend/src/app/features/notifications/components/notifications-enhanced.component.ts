import { Component, inject, OnInit, DestroyRef, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NotificationsService } from '@/app/core/services/notifications.service';
import { Notification, NotificationType, NotificationCategory, NotificationStats } from '@/app/shared/interfaces/notification.interface';
import { HeaderComponent } from '@/app/shared/components';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { DropdownModule } from 'primeng/dropdown';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { TabViewModule } from 'primeng/tabview';
import { BadgeModule } from 'primeng/badge';
import { ScrollPanelModule } from 'primeng/scrollpanel';
import { NotificationDetailComponent } from './notification-detail.component';
import { debounceTime, distinctUntilChanged, Subject } from 'rxjs';

interface FilterOption {
    label: string;
    value: string;
}

interface CategoryTab {
    category: NotificationCategory | 'all';
    label: string;
    icon: string;
    count: number;
}

@Component({
    selector: 'qc-notifications-enhanced',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        HeaderComponent,
        ButtonModule,
        InputTextModule,
        DropdownModule,
        TagModule,
        TooltipModule,
        ConfirmDialogModule,
        TabViewModule,
        BadgeModule,
        ScrollPanelModule,
        NotificationDetailComponent,
    ],
    providers: [ConfirmationService],
    template: `
        <qc-header title="Notifications Center">
            <div class="flex gap-3">
                <div class="flex items-center gap-2 px-4 py-2 bg-gray-50 rounded-lg border-1 border-neutral-150">
                    <i class="pi pi-search text-gray-500"></i>
                    <input
                        type="text"
                        [(ngModel)]="searchQuery"
                        (ngModelChange)="onSearchChange($event)"
                        placeholder="Search notifications..."
                        class="border-none outline-none bg-transparent w-64"
                    />
                </div>
                <p-button
                    icon="pi pi-cog"
                    severity="secondary"
                    [outlined]="true"
                    [pTooltip]="'Notification Settings'"
                    (click)="openSettings()"
                />
                @if (unreadCount() > 0) {
                    <p-button
                        label="Mark All Read"
                        icon="pi pi-check"
                        severity="success"
                        (click)="markAllAsRead()"
                    />
                }
            </div>
        </qc-header>

        <div class="p-10">
            <!-- Stats Overview -->
            <div class="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                <div class="border-1 border-neutral-150 rounded-lg p-6 bg-white shadow-qc">
                    <div class="flex items-center gap-4">
                        <div class="w-12 h-12 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0">
                            <i class="pi pi-bell text-2xl text-gray-600"></i>
                        </div>
                        <div>
                            <div class="text-sm opacity-50 mb-1">Total</div>
                            <div class="text-2xl font-bold">{{ stats().total }}</div>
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
                            <div class="text-2xl font-bold">{{ stats().unread }}</div>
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
                            <div class="text-2xl font-bold">{{ (stats().byPriority && stats().byPriority['urgent']) || 0 }}</div>
                        </div>
                    </div>
                </div>

                <div class="border-1 border-neutral-150 rounded-lg p-6 bg-white shadow-qc">
                    <div class="flex items-center gap-4">
                        <div class="w-12 h-12 rounded-lg bg-blue-100 flex items-center justify-center flex-shrink-0">
                            <i class="pi pi-shield text-2xl text-blue-600"></i>
                        </div>
                        <div>
                            <div class="text-sm opacity-50 mb-1">Security</div>
                            <div class="text-2xl font-bold">{{ getSecurityCount() }}</div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Category Tabs -->
            <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc bg-white">
                <div class="p-6 border-b-1 border-neutral-150 bg-gray-50">
                    <div class="flex items-center justify-between flex-wrap gap-4">
                        <div class="flex-1">
                            <h2 class="text-xl font-bold mb-2">All Notifications</h2>
                            <div class="flex gap-2 flex-wrap">
                                @for (tab of categoryTabs; track tab.category) {
                                    <button
                                        class="px-4 py-2 rounded-lg border-1 transition-all duration-200 flex items-center gap-2"
                                        [class.bg-lime-50]="selectedCategory === tab.category"
                                        [class.border-lime-500]="selectedCategory === tab.category"
                                        [class.text-lime-700]="selectedCategory === tab.category"
                                        [class.font-semibold]="selectedCategory === tab.category"
                                        [class.bg-white]="selectedCategory !== tab.category"
                                        [class.border-neutral-150]="selectedCategory !== tab.category"
                                        [class.hover:bg-gray-50]="selectedCategory !== tab.category"
                                        (click)="selectCategory(tab.category)"
                                    >
                                        <i [class]="tab.icon"></i>
                                        <span>{{ tab.label }}</span>
                                        @if (tab.count > 0) {
                                            <span class="px-2 py-1 rounded-full text-xs font-bold"
                                                [class.bg-lime-200]="selectedCategory === tab.category"
                                                [class.text-lime-800]="selectedCategory === tab.category"
                                                [class.bg-gray-200]="selectedCategory !== tab.category"
                                                [class.text-gray-700]="selectedCategory !== tab.category">
                                                {{ tab.count }}
                                            </span>
                                        }
                                    </button>
                                }
                            </div>
                        </div>

                        <div class="flex items-center gap-3">
                            <p-dropdown
                                [(ngModel)]="selectedFilter"
                                [options]="filterOptions"
                                optionLabel="label"
                                optionValue="value"
                                placeholder="Filter"
                                (onChange)="applyFilter()"
                                [style]="{ 'min-width': '150px' }"
                            />
                            <p-dropdown
                                [(ngModel)]="selectedPriority"
                                [options]="priorityOptions"
                                optionLabel="label"
                                optionValue="value"
                                placeholder="Priority"
                                (onChange)="applyFilter()"
                                [style]="{ 'min-width': '150px' }"
                            />
                        </div>
                    </div>
                </div>

                <!-- Notifications List -->
                <div class="notifications-container">
                    @if (isSearching()) {
                        <div class="text-center py-16 px-4">
                            <i class="pi pi-spin pi-spinner text-4xl text-lime-600 mb-4"></i>
                            <p class="text-lg opacity-70">Searching...</p>
                        </div>
                    } @else if (displayedNotifications.length === 0) {
                        <div class="text-center py-16 px-4">
                            @if (searchQuery) {
                                <i class="pi pi-search text-6xl text-gray-300 mb-4"></i>
                                <h3 class="text-xl font-semibold mb-2 opacity-70">No results found</h3>
                                <p class="opacity-50">Try adjusting your search query</p>
                            } @else {
                                <i class="pi pi-inbox text-6xl text-gray-300 mb-4"></i>
                                <h3 class="text-xl font-semibold mb-2 opacity-70">No notifications</h3>
                                <p class="opacity-50">You're all caught up!</p>
                            }
                        </div>
                    } @else {
                        <div class="notifications-list">
                            @for (notification of displayedNotifications; track notification.id; let i = $index) {
                                <div
                                    class="notification-card flex items-start gap-4 p-5 border-b-1 border-neutral-150 cursor-pointer transition-all duration-200 hover:bg-gray-50"
                                    [class.bg-blue-50]="!notification.isRead"
                                    (click)="handleNotificationClick(notification)"
                                    [style.animation-delay]="(i * 0.03) + 's'"
                                >
                                    <!-- Icon -->
                                    <div
                                        class="w-12 h-12 rounded-lg flex items-center justify-center flex-shrink-0"
                                        [ngClass]="{
                                            'bg-red-100': notification.priority === 'urgent',
                                            'bg-orange-100': notification.priority === 'high',
                                            'bg-lime-100': notification.priority === 'normal',
                                            'bg-gray-100': notification.priority === 'low'
                                        }"
                                    >
                                        <i
                                            [ngClass]="[getNotificationIcon(notification.type).split(' ')[1], 'text-xl']"
                                            [class.text-red-600]="notification.priority === 'urgent'"
                                            [class.text-orange-600]="notification.priority === 'high'"
                                            [class.text-lime-600]="notification.priority === 'normal'"
                                            [class.text-gray-600]="notification.priority === 'low'"
                                        ></i>
                                    </div>

                                    <!-- Content -->
                                    <div class="flex-1 min-w-0">
                                        <div class="flex items-start justify-between gap-4 mb-2">
                                            <div class="flex items-center gap-2 flex-1">
                                                <h4 class="font-semibold text-base">{{ notification.title }}</h4>
                                                @if (!notification.isRead) {
                                                    <span class="w-2 h-2 rounded-full bg-blue-500 flex-shrink-0"></span>
                                                }
                                            </div>
                                            <p-tag
                                                [value]="getPriorityLabel(notification.priority)"
                                                [severity]="getPrioritySeverity(notification.priority)"
                                                [style]="{ 'font-size': '0.7rem' }"
                                            />
                                        </div>

                                        <p class="text-sm opacity-70 mb-3 line-clamp-2">{{ notification.message }}</p>

                                        <div class="flex items-center gap-4 text-xs opacity-50 flex-wrap">
                                            <span class="flex items-center gap-1">
                                                <i class="pi pi-clock"></i>
                                                {{ getTimeAgo(notification.createdAt) }}
                                            </span>
                                            <span class="flex items-center gap-1">
                                                <i class="pi pi-tag"></i>
                                                {{ getCategoryLabel(notification.category) }}
                                            </span>
                                            @if (notification.metadata && notification.metadata['ipAddress']) {
                                                <span class="flex items-center gap-1">
                                                    <i class="pi pi-globe"></i>
                                                    {{ notification.metadata['ipAddress'] }}
                                                </span>
                                            }
                                        </div>
                                    </div>

                                    <!-- Quick Actions -->
                                    <div class="flex gap-2 flex-shrink-0">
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
                        </div>

                        <!-- Load More -->
                        @if (hasMore) {
                            <div class="p-6 text-center border-t-1 border-neutral-150">
                                <p-button
                                    label="Load More"
                                    icon="pi pi-chevron-down"
                                    severity="secondary"
                                    [outlined]="true"
                                    (click)="loadMore()"
                                />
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
    styles: [`
        :host {
            display: block;
        }

        .line-clamp-2 {
            display: -webkit-box;
            -webkit-line-clamp: 2;
            -webkit-box-orient: vertical;
            overflow: hidden;
        }

        .notifications-container {
            max-height: calc(100vh - 500px);
            min-height: 400px;
            overflow-y: auto;
        }

        .notifications-list {
            animation: fadeIn 0.3s ease;
        }

        .notification-card {
            animation: slideInUp 0.4s cubic-bezier(0.4, 0, 0.2, 1) both;
        }

        .notification-card:last-child {
            border-bottom: none;
        }

        @keyframes fadeIn {
            from {
                opacity: 0;
            }
            to {
                opacity: 1;
            }
        }

        @keyframes slideInUp {
            from {
                opacity: 0;
                transform: translateY(20px);
            }
            to {
                opacity: 1;
                transform: translateY(0);
            }
        }

        ::ng-deep .p-dropdown {
            background: white !important;
        }
    `],
})
export class NotificationsEnhancedComponent implements OnInit {
    private notificationsService = inject(NotificationsService);
    private router = inject(Router);
    private confirmationService = inject(ConfirmationService);
    private destroyRef = inject(DestroyRef);

    unreadCount = this.notificationsService.unreadCount;
    stats = signal<NotificationStats>({ total: 0, unread: 0, byCategory: {} as any, byPriority: {} as any });
    isSearching = signal(false);

    allNotifications: Notification[] = [];
    filteredNotifications: Notification[] = [];
    displayedNotifications: Notification[] = [];

    selectedCategory: NotificationCategory | 'all' = 'all';
    selectedFilter = 'all';
    selectedPriority = 'all';
    searchQuery = '';

    private searchSubject = new Subject<string>();

    // Pagination
    pageSize = 20;
    currentPage = 0;
    hasMore = false;

    selectedNotification: Notification | null = null;
    isDetailVisible = false;

    categoryTabs: CategoryTab[] = [];

    filterOptions: FilterOption[] = [
        { label: 'All Status', value: 'all' },
        { label: 'Unread Only', value: 'unread' },
        { label: 'Read Only', value: 'read' },
    ];

    priorityOptions: FilterOption[] = [
        { label: 'All Priorities', value: 'all' },
        { label: 'Urgent', value: 'urgent' },
        { label: 'High', value: 'high' },
        { label: 'Normal', value: 'normal' },
        { label: 'Low', value: 'low' },
    ];

    ngOnInit(): void {
        this.initializeSearchDebounce();
        this.loadNotifications();
        this.loadStats();
    }

    initializeSearchDebounce(): void {
        this.searchSubject
            .pipe(
                debounceTime(300),
                distinctUntilChanged(),
                takeUntilDestroyed(this.destroyRef)
            )
            .subscribe(query => {
                if (query) {
                    this.isSearching.set(true);
                    this.notificationsService.searchNotifications(query).subscribe(results => {
                        this.filteredNotifications = results;
                        this.updateDisplayedNotifications();
                        this.isSearching.set(false);
                    });
                } else {
                    this.applyFilter();
                    this.isSearching.set(false);
                }
            });
    }

    loadNotifications(): void {
        this.notificationsService
            .getNotifications()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(notifications => {
                this.allNotifications = notifications;
                this.updateCategoryTabs();
                this.applyFilter();
            });
    }

    loadStats(): void {
        this.notificationsService
            .getStats()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(stats => {
                this.stats.set(stats);
            });
    }

    updateCategoryTabs(): void {
        const categoryCounts: Record<string, number> = {};
        
        this.allNotifications.forEach(n => {
            categoryCounts[n.category] = (categoryCounts[n.category] || 0) + 1;
        });

        this.categoryTabs = [
            {
                category: 'all',
                label: 'All',
                icon: 'pi pi-list',
                count: this.allNotifications.length,
            },
            {
                category: NotificationCategory.SYSTEM_SECURITY,
                label: 'Security',
                icon: 'pi pi-shield',
                count: categoryCounts[NotificationCategory.SYSTEM_SECURITY] || 0,
            },
            {
                category: NotificationCategory.PROJECT_LIFECYCLE,
                label: 'Projects',
                icon: 'pi pi-briefcase',
                count: categoryCounts[NotificationCategory.PROJECT_LIFECYCLE] || 0,
            },
            {
                category: NotificationCategory.TASK_MANAGEMENT,
                label: 'Tasks',
                icon: 'pi pi-check-square',
                count: categoryCounts[NotificationCategory.TASK_MANAGEMENT] || 0,
            },
            {
                category: NotificationCategory.DOCUMENT_WORKFLOW,
                label: 'Documents',
                icon: 'pi pi-file',
                count: categoryCounts[NotificationCategory.DOCUMENT_WORKFLOW] || 0,
            },
            {
                category: NotificationCategory.SAMPLE_MANAGEMENT,
                label: 'Test Results',
                icon: 'pi pi-chart-line',
                count: categoryCounts[NotificationCategory.SAMPLE_MANAGEMENT] || 0,
            },
            {
                category: NotificationCategory.DEVIATION_COMPLIANCE,
                label: 'Compliance',
                icon: 'pi pi-exclamation-triangle',
                count: categoryCounts[NotificationCategory.DEVIATION_COMPLIANCE] || 0,
            },
            {
                category: NotificationCategory.COLLABORATION,
                label: 'Collaboration',
                icon: 'pi pi-users',
                count: categoryCounts[NotificationCategory.COLLABORATION] || 0,
            },
        ];
    }

    selectCategory(category: NotificationCategory | 'all'): void {
        this.selectedCategory = category;
        this.currentPage = 0;
        this.applyFilter();
    }

    applyFilter(): void {
        let filtered = [...this.allNotifications];

        // Category filter
        if (this.selectedCategory !== 'all') {
            filtered = filtered.filter(n => n.category === this.selectedCategory);
        }

        // Read/Unread filter
        if (this.selectedFilter === 'unread') {
            filtered = filtered.filter(n => !n.isRead);
        } else if (this.selectedFilter === 'read') {
            filtered = filtered.filter(n => n.isRead);
        }

        // Priority filter
        if (this.selectedPriority !== 'all') {
            filtered = filtered.filter(n => n.priority === this.selectedPriority);
        }

        this.filteredNotifications = filtered;
        this.currentPage = 0;
        this.updateDisplayedNotifications();
    }

    updateDisplayedNotifications(): void {
        const start = 0;
        const end = (this.currentPage + 1) * this.pageSize;
        this.displayedNotifications = this.filteredNotifications.slice(start, end);
        this.hasMore = end < this.filteredNotifications.length;
    }

    loadMore(): void {
        this.currentPage++;
        this.updateDisplayedNotifications();
    }

    onSearchChange(query: string): void {
        this.searchSubject.next(query);
    }

    markAllAsRead(): void {
        this.notificationsService.markAllAsRead().subscribe(() => {
            this.loadNotifications();
            this.loadStats();
        });
    }

    markAsRead(notification: Notification, event: Event): void {
        event.stopPropagation();
        this.notificationsService.markAsRead(notification.id).subscribe(() => {
            this.loadNotifications();
            this.loadStats();
        });
    }

    deleteNotification(notification: Notification, event: Event): void {
        event.stopPropagation();
        this.confirmationService.confirm({
            target: event.target as EventTarget,
            message: 'Delete this notification?',
            icon: 'pi pi-exclamation-triangle',
            accept: () => {
                this.notificationsService.deleteNotification(notification.id).subscribe(() => {
                    this.loadNotifications();
                    this.loadStats();
                });
            },
        });
    }

    handleNotificationClick(notification: Notification): void {
        this.selectedNotification = notification;
        this.isDetailVisible = true;
        
        if (!notification.isRead) {
            this.notificationsService.markAsRead(notification.id).subscribe(() => {
                this.loadNotifications();
                this.loadStats();
            });
        }
    }

    closeDetail(): void {
        this.isDetailVisible = false;
        setTimeout(() => {
            this.selectedNotification = null;
        }, 300);
    }

    onNotificationUpdated(): void {
        this.loadNotifications();
        this.loadStats();
    }

    openSettings(): void {
        this.router.navigate(['/notifications/preferences']);
    }

    getSecurityCount(): number {
        return this.stats().byCategory?.[NotificationCategory.SYSTEM_SECURITY] || 0;
    }

    getNotificationIcon(type: NotificationType): string {
        const iconMap: Record<string, string> = {
            // Documents
            DOCUMENT_UPLOAD: 'pi pi-upload',
            DOCUMENT_APPROVED: 'pi pi-check-circle',
            DOCUMENT_REJECTED: 'pi pi-times-circle',
            DOCUMENT_VERSION_UPDATE: 'pi pi-refresh',
            DOCUMENT_REVIEW_REQUEST: 'pi pi-eye',
            DOCUMENT_COMMENT: 'pi pi-comment',
            DOCUMENT_SHARED: 'pi pi-share-alt',
            
            // Access
            CLIENT_ACCESS_GRANTED: 'pi pi-key',
            CONSULTANT_ASSIGNED: 'pi pi-user-plus',
            
            // Dispositions
            DISPOSITION_CREATED: 'pi pi-exclamation-triangle',
            DISPOSITION_FINISHED: 'pi pi-check-square',
            DISPOSITION_UPDATED: 'pi pi-pencil',
            
            // Templates
            TEMPLATE_INGESTED: 'pi pi-file-plus',
            TEMPLATE_UPDATED: 'pi pi-file-edit',
            
            // Warehouse & Lab
            WAREHOUSE_ALERT: 'pi pi-warehouse',
            LAB_ALERT: 'pi pi-shield',
            
            // Batches
            BATCH_RELEASED: 'pi pi-check',
            BATCH_REJECTED: 'pi pi-ban',
            PRODUCT_UPDATED: 'pi pi-box',
            
            // Deviations
            DEVIATION_CREATED: 'pi pi-flag',
            DEVIATION_ALERT: 'pi pi-flag-fill',
            CHANGE_CONTROL_CREATED: 'pi pi-cog',
            QUALITY_EXCEPTION: 'pi pi-exclamation-circle',
            
            // Security
            DEVICE_AUTH_ALERT: 'pi pi-mobile',
            LOGIN_ACTIVITY: 'pi pi-sign-in',
            PASSWORD_CHANGE: 'pi pi-lock',
            PASSWORD_RESET: 'pi pi-lock-open',
            FAILED_LOGIN_ATTEMPT: 'pi pi-times-circle',
            PERMISSION_CHANGE: 'pi pi-key',
            ACCOUNT_LOCKOUT: 'pi pi-ban',
            USER_ROLE_MODIFIED: 'pi pi-user-edit',
            SYSTEM_CONFIG_CHANGE: 'pi pi-cog',
            SUSPICIOUS_ACTIVITY: 'pi pi-eye',
            
            // Projects
            PROJECT_CREATED: 'pi pi-plus',
            PROJECT_DRAFT_APPROVAL: 'pi pi-file',
            PROJECT_STATUS_CHANGE: 'pi pi-sync',
            PROJECT_TIMELINE_UPDATE: 'pi pi-calendar',
            PROJECT_DEADLINE_WARNING: 'pi pi-clock',
            PROJECT_COMPLETED: 'pi pi-check-circle',
            
            // Tasks
            TASK_ASSIGNED: 'pi pi-clipboard',
            TASK_REASSIGNED: 'pi pi-users',
            TASK_PRIORITY_CHANGE: 'pi pi-arrow-up',
            TASK_DUE_DATE_CHANGE: 'pi pi-calendar',
            TASK_STATUS_UPDATE: 'pi pi-sync',
            TASK_COMPLETED: 'pi pi-check',
            TASK_COMMENT: 'pi pi-comment',
            
            // Test Results / Sample Management
            SAMPLE_REQUEST: 'pi pi-send',
            SAMPLE_COLLECTION: 'pi pi-inbox',
            LAB_TEST_STATUS: 'pi pi-spinner',
            TEST_RESULT_AVAILABLE: 'pi pi-check-square',
            OUT_OF_SPEC_ALERT: 'pi pi-exclamation-triangle',
            SAMPLE_READY_FOR_INSPECTION: 'pi pi-eye',
            
            // Collaboration
            MENTION: 'pi pi-at',
            DISCUSSION_THREAD_UPDATE: 'pi pi-comments',
            COMMENT_REPLY: 'pi pi-reply',
            COMMENT_REACTION: 'pi pi-heart',
            TEAM_ASSIGNMENT: 'pi pi-users',
            
            // System
            SYSTEM_ANNOUNCEMENT: 'pi pi-megaphone',
        };

        return iconMap[type] || 'pi pi-bell';
    }

    getPriorityLabel(priority: string): string {
        return priority.toUpperCase();
    }

    getPrioritySeverity(priority: string): 'success' | 'info' | 'warning' | 'danger' {
        const map: Record<string, 'success' | 'info' | 'warning' | 'danger'> = {
            low: 'info',
            normal: 'success',
            high: 'warning',
            urgent: 'danger',
        };
        return map[priority] || 'info';
    }

    getCategoryLabel(category: NotificationCategory): string {
        return category.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
    }

    getTimeAgo(date: Date): string {
        const now = new Date();
        const seconds = Math.floor((now.getTime() - new Date(date).getTime()) / 1000);

        if (seconds < 60) return 'Just now';
        if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
        if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
        if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
        return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }
}

