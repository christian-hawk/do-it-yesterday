import { Component, inject, OnInit, DestroyRef, signal, computed, ViewChild, ElementRef, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NotificationsService } from '@/app/core/services/notifications.service';
import { Notification, NotificationType, NotificationCategory, NotificationStats } from '@/app/shared/interfaces/notification.interface';
import { NotificationHelpers } from '@/app/shared/utils';
import { HeaderComponent } from '@/app/shared/components';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { DropdownModule } from 'primeng/dropdown';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService, MessageService } from 'primeng/api';
import { BadgeModule } from 'primeng/badge';
import { SkeletonModule } from 'primeng/skeleton';
import { ToastModule } from 'primeng/toast';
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
    color: string;
    count: number;
}

interface NotificationGroup {
    label: string;
    notifications: Notification[];
}

@Component({
    selector: 'qc-notifications-professional',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        RouterLink,
        HeaderComponent,
        ButtonModule,
        InputTextModule,
        DropdownModule,
        TagModule,
        TooltipModule,
        ConfirmDialogModule,
        BadgeModule,
        SkeletonModule,
        ToastModule,
        NotificationDetailComponent,
    ],
    providers: [ConfirmationService, MessageService],
    template: `
        <qc-header title="Notifications">
            <div class="flex items-center gap-3">
                <div class="relative">
                    <i class="pi pi-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"></i>
                    <input
                        type="text"
                        [(ngModel)]="searchQuery"
                        (ngModelChange)="onSearchChange($event)"
                        placeholder="Search notifications..."
                        class="pl-10 pr-10 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-lime-500 focus:border-transparent w-64"
                    />
                    @if (searchQuery) {
                        <button class="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600" (click)="clearSearch()">
                            <i class="pi pi-times"></i>
                        </button>
                    }
                </div>
                <p-button
                    icon="pi pi-cog"
                    severity="secondary"
                    [outlined]="true"
                    [rounded]="true"
                    [pTooltip]="'Settings'"
                    tooltipPosition="bottom"
                    (click)="openSettings()"
                />
                @if (activeView() === 'inbox') {
                    @if (unreadCount() > 0) {
                        <p-button
                            label="Mark All Read"
                            icon="pi pi-check-circle"
                            [rounded]="true"
                            (click)="markAllAsRead()"
                        />
                    }
                    @if (stats().total > 0) {
                        <p-button
                            label="Archive All"
                            icon="pi pi-inbox"
                            severity="secondary"
                            [outlined]="true"
                            [rounded]="true"
                            (click)="archiveAllNotifications()"
                        />
                    }
                }
                @if (allNotifications().length > 0) {
                    <p-button
                        label="Delete All"
                        icon="pi pi-trash"
                        severity="danger"
                        [outlined]="true"
                        [rounded]="true"
                        (click)="deleteAllNotifications()"
                    />
                }
            </div>
        </qc-header>

        <div class="p-10 max-w-[1400px] mx-auto">
            <!-- Stats Cards -->
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                        <div class="bg-white rounded-lg p-6 shadow-qc border-1 border-neutral-150 hover:shadow-md transition-shadow">
                            <div class="flex items-start gap-4">
                                <div class="relative">
                                    <div class="w-14 h-14 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600 text-xl">
                                        <i class="pi pi-bell"></i>
                                    </div>
                                </div>
                                <div class="flex-1">
                                    <div class="text-sm font-medium text-gray-600 mb-1">Total Notifications</div>
                                    <div class="text-3xl font-bold text-gray-900">{{ stats().total }}</div>
                                    <div class="text-xs text-gray-500 mt-1">All time</div>
                                </div>
                            </div>
                        </div>

                <div class="bg-white rounded-lg p-6 shadow-qc border-1 border-neutral-150 hover:shadow-md transition-shadow">
                    <div class="flex items-start gap-4">
                        <div class="relative">
                            <div class="w-14 h-14 rounded-lg bg-orange-100 flex items-center justify-center text-orange-600 text-xl">
                                <i class="pi pi-envelope"></i>
                            </div>
                            @if (stats().unread > 0) {
                                <div class="absolute -top-1 -right-1 w-3 h-3 bg-orange-500 rounded-full animate-pulse"></div>
                            }
                        </div>
                        <div class="flex-1">
                            <div class="text-sm font-medium text-gray-600 mb-1">Unread</div>
                            <div class="text-3xl font-bold text-gray-900">{{ stats().unread }}</div>
                            <div class="text-xs text-gray-500 mt-1">Needs attention</div>
                        </div>
                    </div>
                </div>

                <div class="bg-white rounded-lg p-6 shadow-qc border-1 border-neutral-150 hover:shadow-md transition-shadow">
                    <div class="flex items-start gap-4">
                        <div class="relative">
                            <div class="w-14 h-14 rounded-lg bg-red-100 flex items-center justify-center text-red-600 text-xl">
                                <i class="pi pi-exclamation-triangle"></i>
                            </div>
                            @if (getUrgentCount() > 0) {
                                <div class="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full animate-pulse"></div>
                            }
                        </div>
                        <div class="flex-1">
                            <div class="text-sm font-medium text-gray-600 mb-1">Urgent</div>
                            <div class="text-3xl font-bold text-gray-900">{{ getUrgentCount() }}</div>
                            <div class="text-xs text-gray-500 mt-1">High priority</div>
                        </div>
                    </div>
                </div>

                <div class="bg-white rounded-lg p-6 shadow-qc border-1 border-neutral-150 hover:shadow-md transition-shadow">
                    <div class="flex items-start gap-4">
                        <div class="w-14 h-14 rounded-lg bg-purple-100 flex items-center justify-center text-purple-600 text-xl">
                            <i class="pi pi-shield"></i>
                        </div>
                        <div class="flex-1">
                            <div class="text-sm font-medium text-gray-600 mb-1">Security</div>
                            <div class="text-3xl font-bold text-gray-900">{{ getSecurityCount() }}</div>
                            <div class="text-xs mt-1">
                                <a (click)="viewSecurityDashboard()" class="text-lime-600 hover:underline cursor-pointer font-medium">View dashboard →</a>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Inbox / Archived Toggle -->
            <div class="flex items-center gap-1 mb-6 bg-gray-100 rounded-lg p-1 w-fit">
                <button
                    class="px-5 py-2.5 rounded-md text-sm font-medium transition-all duration-200 flex items-center gap-2"
                    [class]="activeView() === 'inbox' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'"
                    (click)="switchView('inbox')"
                >
                    <i class="pi pi-inbox"></i>
                    <span>Inbox</span>
                    @if (unreadCount() > 0) {
                        <span class="px-1.5 py-0.5 text-xs font-semibold rounded-full bg-lime-600 text-white">{{ unreadCount() }}</span>
                    }
                </button>
                <button
                    class="px-5 py-2.5 rounded-md text-sm font-medium transition-all duration-200 flex items-center gap-2"
                    [class]="activeView() === 'archived' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'"
                    (click)="switchView('archived')"
                >
                    <i class="pi pi-folder"></i>
                    <span>Archived</span>
                </button>
            </div>

            <!-- Filter Bar -->
            <div class="bg-white rounded-lg shadow-qc border-1 border-neutral-150 p-4 mb-6">
                <div class="flex items-center gap-4">
                    <!-- Category Tabs - Scrollable -->
                    <div class="flex-1 overflow-x-auto overflow-y-hidden">
                        <div class="flex items-center gap-2 min-w-max">
                            @for (tab of categoryTabs; track tab.category) {
                                <button
                                    class="px-4 py-2 rounded-lg transition-all duration-200 flex items-center gap-2 whitespace-nowrap"
                                    [class]="selectedCategory === tab.category ? 'bg-lime-50 text-lime-700 font-medium border-1 border-lime-200' : 'bg-gray-50 text-gray-600 hover:bg-gray-100 border-1 border-transparent'"
                                    (click)="selectCategory(tab.category)"
                                >
                                    <span [style.color]="tab.color">
                                        <i [class]="tab.icon"></i>
                                    </span>
                                    <span>{{ tab.label }}</span>
                                    @if (tab.category === 'all' && tab.count > 0) {
                                        <span class="px-2 py-0.5 text-xs rounded-full bg-white text-gray-700 font-medium">{{ tab.count }}</span>
                                    }
                                </button>
                            }
                        </div>
                    </div>

                    <!-- Divider -->
                    <div class="h-8 w-px bg-gray-200 flex-shrink-0"></div>

                    <!-- Filter Controls - Fixed -->
                    <div class="flex items-center gap-3 flex-shrink-0">
                        <div class="flex items-center gap-2">
                            <label class="text-sm text-gray-600 font-medium whitespace-nowrap">Status</label>
                            <p-dropdown
                                [(ngModel)]="selectedFilter"
                                [options]="filterOptions"
                                optionLabel="label"
                                optionValue="value"
                                (onChange)="applyFilter()"
                                [style]="{ 'min-width': '120px' }"
                            />
                        </div>
                        <div class="flex items-center gap-2">
                            <label class="text-sm text-gray-600 font-medium whitespace-nowrap">Priority</label>
                            <p-dropdown
                                [(ngModel)]="selectedPriority"
                                [options]="priorityOptions"
                                optionLabel="label"
                                optionValue="value"
                                (onChange)="applyFilter()"
                                [style]="{ 'min-width': '120px' }"
                            />
                        </div>
                    </div>
                </div>
            </div>

            <!-- Notifications List with Time Grouping -->
            <div class="space-y-6">
                @if (loading()) {
                    <div class="space-y-4">
                        @for (item of [1,2,3,4,5]; track item) {
                            <div class="bg-white rounded-lg p-5 shadow-qc border-1 border-neutral-150 flex items-start gap-4">
                                <p-skeleton shape="circle" size="3rem" />
                                <div class="flex-1">
                                    <p-skeleton width="60%" height="1.2rem" />
                                    <p-skeleton width="90%" height="0.9rem" styleClass="mt-2" />
                                    <p-skeleton width="40%" height="0.8rem" styleClass="mt-2" />
                                </div>
                            </div>
                        }
                    </div>
                } @else if (isSearching()) {
                    <div class="text-center py-16 px-4">
                        <i class="pi pi-spin pi-spinner text-4xl text-lime-600 mb-4 block"></i>
                        <h3 class="text-xl font-semibold text-gray-900 mb-2">Searching...</h3>
                        <p class="text-sm text-gray-500">Finding relevant notifications</p>
                    </div>
                } @else if (notificationGroups().length === 0) {
                    <div class="text-center py-16 px-4">
                        @if (searchQuery) {
                            <i class="pi pi-search text-6xl text-gray-300 mb-4 block"></i>
                            <h3 class="text-xl font-semibold text-gray-900 mb-2">No results found</h3>
                            <p class="text-sm text-gray-500 mb-6">Try adjusting your search query or filters</p>
                            <p-button
                                label="Clear search"
                                icon="pi pi-times"
                                (click)="clearSearch()"
                            />
                        } @else {
                            <i class="pi pi-check-circle text-6xl text-gray-300 mb-4 block"></i>
                            <h3 class="text-xl font-semibold text-gray-900 mb-2">You're all caught up!</h3>
                            <p class="text-sm text-gray-500">No new notifications at the moment</p>
                        }
                    </div>
                } @else {
                    @for (group of notificationGroups(); track group.label) {
                        <div class="mb-8">
                            <div class="flex items-center justify-between mb-4 px-2">
                                <span class="text-lg font-semibold text-gray-900">{{ group.label }}</span>
                                <span class="px-3 py-1 text-sm font-medium text-gray-600 bg-gray-100 rounded-full">{{ group.notifications.length }}</span>
                            </div>

                            <div class="space-y-3">
                                @for (notification of group.notifications; track notification.id) {
                                <div
                                    class="bg-white rounded-lg shadow-qc border-1 border-neutral-150 hover:shadow-md hover:bg-gray-50 transition-all duration-200 cursor-pointer relative group"
                                    [class.border-l-4]="!notification.isRead"
                                    [class.border-l-lime-600]="!notification.isRead"
                                    [class.bg-blue-50]="!notification.isRead"
                                    (click)="handleNotificationClick(notification)"
                                    [attr.aria-label]="'Notification: ' + notification.title + (notification.isRead ? ' (read)' : ' (unread)')"
                                    tabindex="0"
                                    (keydown.enter)="handleNotificationClick(notification)"
                                    (keydown.space)="handleNotificationClick(notification); $event.preventDefault()"
                                >
                                        <div class="p-5 flex items-start gap-4">
                                            <div class="flex-shrink-0 w-12 h-12 rounded-lg flex items-center justify-center text-xl"
                                                 [class.bg-blue-50]="notification.priority === 'low'"
                                                 [class.text-blue-600]="notification.priority === 'low'"
                                                 [class.bg-lime-50]="notification.priority === 'normal'"
                                                 [class.text-lime-600]="notification.priority === 'normal'"
                                                 [class.bg-orange-50]="notification.priority === 'high'"
                                                 [class.text-orange-600]="notification.priority === 'high'"
                                                 [class.bg-red-50]="notification.priority === 'urgent'"
                                                 [class.text-red-600]="notification.priority === 'urgent'">
                                                <i [class]="getNotificationIcon(notification.type)"></i>
                                            </div>

                                            <div class="flex-1 min-w-0">
                                                <div class="flex items-start justify-between gap-2 mb-2">
                                                    <h4 class="text-base font-semibold text-gray-900 flex items-center gap-2">
                                                        {{ notification.title }}
                                                        @if (!notification.isRead) {
                                                            <span class="w-2 h-2 bg-lime-500 rounded-full"></span>
                                                        }
                                                    </h4>
                                                    <p-tag
                                                        [value]="notification.priority"
                                                        [severity]="getPrioritySeverity(notification.priority)"
                                                        [rounded]="true"
                                                    />
                                                </div>

                                                <p class="text-sm text-gray-600 mb-3 line-clamp-2">{{ notification.message }}</p>

                                                @if (notification.actionUrl) {
                                                    <a 
                                                        [routerLink]="notification.actionUrl" 
                                                        class="inline-flex items-center gap-2 text-sm text-lime-600 hover:text-lime-700 mb-3 px-3 py-1.5 bg-lime-50 rounded-lg hover:bg-lime-100 transition-colors"
                                                        (click)="$event.stopPropagation()"
                                                    >
                                                        <i class="pi pi-link"></i>
                                                        <span class="font-medium truncate max-w-xs">{{ notification.actionUrl }}</span>
                                                        <i class="pi pi-arrow-right"></i>
                                                    </a>
                                                }

                                                <div class="flex flex-wrap items-center gap-3 text-xs text-gray-500">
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
                                                            <i class="pi pi-map-marker"></i>
                                                            {{ notification.metadata['ipAddress'] }}
                                                        </span>
                                                    }
                                                </div>
                                            </div>

                                            <div class="flex-shrink-0 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                @if (activeView() === 'inbox') {
                                                    @if (!notification.isRead) {
                                                        <button
                                                            class="w-10 h-10 rounded-lg bg-gray-100 hover:bg-lime-100 text-gray-600 hover:text-lime-600 flex items-center justify-center transition-colors"
                                                            pTooltip="Mark as read"
                                                            tooltipPosition="left"
                                                            (click)="markAsRead(notification, $event)"
                                                            [attr.aria-label]="'Mark notification as read'"
                                                        >
                                                            <i class="pi pi-check"></i>
                                                        </button>
                                                    }
                                                    <button
                                                        class="w-10 h-10 rounded-lg bg-gray-100 hover:bg-blue-100 text-gray-600 hover:text-blue-600 flex items-center justify-center transition-colors"
                                                        pTooltip="Archive"
                                                        tooltipPosition="left"
                                                        (click)="archiveNotification(notification, $event)"
                                                        [attr.aria-label]="'Archive notification'"
                                                    >
                                                        <i class="pi pi-inbox"></i>
                                                    </button>
                                                }
                                                <button
                                                    class="w-10 h-10 rounded-lg bg-gray-100 hover:bg-red-100 text-gray-600 hover:text-red-600 flex items-center justify-center transition-colors"
                                                    pTooltip="Delete"
                                                    tooltipPosition="left"
                                                    (click)="deleteNotification(notification, $event)"
                                                    [attr.aria-label]="'Delete notification'"
                                                >
                                                    <i class="pi pi-trash"></i>
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                }
                            </div>
                        </div>
                    }

                    <!-- Infinite scroll trigger -->
                    @if (hasMorePages()) {
                        <div class="py-8 flex justify-center" #loadMoreTrigger>
                            @if (loadingMore()) {
                                <div class="flex items-center gap-3 text-gray-600">
                                    <i class="pi pi-spin pi-spinner text-xl"></i>
                                    <span>Loading more notifications...</span>
                                </div>
                            } @else {
                                <button class="px-6 py-3 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors flex items-center gap-2 font-medium text-gray-700" (click)="loadMore()">
                                    <span>Load More Notifications</span>
                                    <i class="pi pi-arrow-down"></i>
                                </button>
                            }
                        </div>
                    }
                    
                    @if (!hasMorePages() && allNotifications().length > 0) {
                        <div class="py-8 flex items-center justify-center gap-2 text-gray-500">
                            <i class="pi pi-check-circle"></i>
                            <span>You've reached the end</span>
                        </div>
                    }
                }
            </div>
        </div>

        <p-confirmDialog />
        <p-toast position="top-right" />

        <qc-notification-detail
            [notification]="selectedNotification"
            [isVisible]="isDetailVisible"
            (close)="closeDetail()"
            (notificationUpdated)="onNotificationUpdated()"
        />
    `,
})

export class NotificationsProfessionalComponent implements OnInit, AfterViewInit {
    private notificationsService = inject(NotificationsService);
    private router = inject(Router);
    private confirmationService = inject(ConfirmationService);
    private messageService = inject(MessageService);
    private destroyRef = inject(DestroyRef);
    
    @ViewChild('loadMoreTrigger') loadMoreTrigger?: ElementRef<HTMLDivElement>;
    private intersectionObserver?: IntersectionObserver;

    unreadCount = this.notificationsService.unreadCount;
    stats = signal<NotificationStats>({ 
        total: 0, 
        unread: 0, 
        read: 0,
        byCategory: {} as any, 
        byPriority: {} as any,
        recentActivity: {
            last24Hours: 0,
            last7Days: 0,
            last30Days: 0
        }
    });
    activeView = signal<'inbox' | 'archived'>('inbox');
    loading = signal(true);
    isSearching = signal(false);
    loadingMore = signal(false);

    // Local notifications storage for pagination (append mode)
    private localNotificationsSignal = signal<Notification[]>([]);
    allNotifications = this.localNotificationsSignal.asReadonly();
    
    // Signals for filters to make them reactive
    private selectedCategorySignal = signal<NotificationCategory | 'all'>('all');
    private selectedFilterSignal = signal<string>('all');
    private selectedPrioritySignal = signal<string>('all');
    private searchQuerySignal = signal<string>('');
    
    // Computed signal for filtered notifications
    // The backend is now responsible for all filtering (category, status, priority).
    // This computed signal should just pass through the data received from the backend.
    // The search logic is handled separately and replaces the contents of `allNotifications`.
    filteredNotifications = computed(() => {
        return [...this.allNotifications()];
    });
    
    // Make page state reactive
    private currentPageSignal = signal<number>(1); // Start at page 1
    pageSize = 20;
    hasMorePages = signal(true); // Track if more pages available from backend
    totalNotifications = signal(0);
    
    // Computed signal for notification groups (no client-side pagination, loaded via infinite scroll)
    notificationGroups = computed(() => {
        const groups: Record<string, Notification[]> = {
            'Today': [],
            'Yesterday': [],
            'This Week': [],
            'Earlier': []
        };

        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        const weekAgo = new Date(today);
        weekAgo.setDate(weekAgo.getDate() - 7);

        const filtered = this.filteredNotifications();

        filtered.forEach((notification: Notification) => {
            const notifDate = new Date(notification.createdAt);
            
            if (notifDate >= today) {
                groups['Today'].push(notification);
            } else if (notifDate >= yesterday) {
                groups['Yesterday'].push(notification);
            } else if (notifDate >= weekAgo) {
                groups['This Week'].push(notification);
            } else {
                groups['Earlier'].push(notification);
            }
        });

        return Object.entries(groups)
            .filter(([, notifications]) => notifications.length > 0)
            .map(([label, notifications]) => ({ label, notifications }));
    });

    // Keep non-signal versions for two-way binding with [(ngModel)]
    selectedCategory: NotificationCategory | 'all' = 'all';
    selectedFilter = 'all';
    selectedPriority = 'all';
    searchQuery = '';

    private searchSubject: Subject<string> = new Subject<string>();
    
    // Keep non-signal version for compatibility
    currentPage = 0;

    selectedNotification: Notification | null = null;
    isDetailVisible = false;

    categoryTabs: CategoryTab[] = [];

    filterOptions: FilterOption[] = [
        { label: 'All', value: 'all' },
        { label: 'Unread', value: 'unread' },
        { label: 'Read', value: 'read' },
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

    ngAfterViewInit(): void {
        this.setupInfiniteScroll();
    }

    /**
     * Setup IntersectionObserver for infinite scroll
     */
    setupInfiniteScroll(): void {
        // Wait a bit for the template to render
        setTimeout(() => {
            if (!this.loadMoreTrigger) return;

            this.intersectionObserver = new IntersectionObserver(
                (entries) => {
                    const [entry] = entries;
                    // When the trigger element becomes visible, load more
                    if (entry.isIntersecting && this.hasMorePages() && !this.loadingMore()) {
                        this.loadMore();
                    }
                },
                {
                    root: null, // viewport
                    rootMargin: '100px', // Load 100px before reaching the trigger
                    threshold: 0.1
                }
            );

            this.intersectionObserver.observe(this.loadMoreTrigger.nativeElement);
        }, 100);
    }

    /**
     * Cleanup IntersectionObserver
     */
    ngOnDestroy(): void {
        if (this.intersectionObserver) {
            this.intersectionObserver.disconnect();
        }
    }

    initializeSearchDebounce(): void {
        this.searchSubject
            .pipe(
                debounceTime(300),
                distinctUntilChanged(),
                takeUntilDestroyed(this.destroyRef)
            )
            .subscribe({
                next: (query) => {
                    const searchQuery = query as string;
                    this.searchQuerySignal.set(searchQuery);
                    
                    // Backend requires minimum 2 characters
                    if (searchQuery && searchQuery.length >= 2) {
                        // Call backend search when there's a valid query
                        this.isSearching.set(true);
                        this.notificationsService.searchNotifications(searchQuery)
                            .pipe(takeUntilDestroyed(this.destroyRef))
                            .subscribe({
                                next: (results: Notification[]) => {
                                    // Replace local notifications with search results
                                    this.localNotificationsSignal.set(results);
                                    this.isSearching.set(false);
                                    this.hasMorePages.set(false); // No pagination for search results
                                },
                                error: (error: unknown) => {
                                    console.error('Error searching notifications:', error);
                                    this.isSearching.set(false);
                                    this.messageService.add({
                                        severity: 'error',
                                        summary: 'Search Error',
                                        detail: 'Failed to search notifications. Please try again.',
                                    });
                                },
                            });
                    } else if (searchQuery.length === 0) {
                        // Clear search - reload notifications with current filters
                        this.loadNotifications();
                    }
                    // If query length is 1, do nothing (wait for more characters)
                },
                error: (error: unknown) => {
                    console.error('Error in search query stream:', error);
                }
            });
    }

    /**
     * Load first page of notifications (initial load or refresh)
     */
    loadNotifications(): void {
        this.loading.set(true);
        this.currentPageSignal.set(1);
        this.currentPage = 1;
        
        // Build query params with filters
        const queryParams: any = {
            page: 1,
            limit: this.pageSize,
            isArchived: this.activeView() === 'archived' ? 'true' : 'false'
        };

        // Add filters if applied
        if (this.selectedCategory !== 'all') {
            queryParams.category = this.selectedCategory;
        }
        if (this.selectedPriority !== 'all') {
            queryParams.priority = this.selectedPriority;
        }
        if (this.selectedFilter === 'unread') {
            queryParams.isRead = 'false';
        } else if (this.selectedFilter === 'read') {
            queryParams.isRead = 'true';
        }

        this.notificationsService
            .loadNotifications(queryParams)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (notifications: Notification[]) => {
                    // Reset local notifications
                    this.localNotificationsSignal.set(notifications);

                    // Update hasMore based on if we got a full page
                    this.hasMorePages.set(notifications.length >= this.pageSize);

                    this.loading.set(false);
                },
                error: (error: unknown) => {
                    console.error('Error loading notifications:', error);
                    this.loading.set(false);
                    this.hasMorePages.set(false);
                },
            });
    }

    loadStats(): void {
        this.notificationsService
            .getStats()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (stats: NotificationStats) => {
                    this.stats.set(stats);
                    // Update category tabs with actual backend counts
                    this.updateCategoryTabs();
                },
                error: (error: unknown) => {
                    console.error('Error loading stats:', error);
                },
            });
    }

    /**
     * Update category tabs with counts from backend stats
     * Uses actual database counts, not just loaded notifications
     */
    updateCategoryTabs(): void {
        const currentStats = this.stats();
        const categoryCounts = currentStats.byCategory || {};
        const totalCount = currentStats.total || 0;

        this.categoryTabs = [
            { category: 'all', label: 'All', icon: 'pi pi-list', color: '#64748b', count: totalCount },
            { category: NotificationCategory.SYSTEM_SECURITY, label: 'Security', icon: 'pi pi-shield', color: '#ef4444', count: categoryCounts[NotificationCategory.SYSTEM_SECURITY] || 0 },
            { category: NotificationCategory.PROJECT_LIFECYCLE, label: 'Projects', icon: 'pi pi-briefcase', color: '#3b82f6', count: categoryCounts[NotificationCategory.PROJECT_LIFECYCLE] || 0 },
            { category: NotificationCategory.TASK_MANAGEMENT, label: 'Tasks', icon: 'pi pi-check-square', color: '#10b981', count: categoryCounts[NotificationCategory.TASK_MANAGEMENT] || 0 },
            { category: NotificationCategory.DOCUMENT_WORKFLOW, label: 'Documents', icon: 'pi pi-file', color: '#8b5cf6', count: categoryCounts[NotificationCategory.DOCUMENT_WORKFLOW] || 0 },
            { category: NotificationCategory.SAMPLE_MANAGEMENT, label: 'Test Results', icon: 'pi pi-chart-line', color: '#f59e0b', count: categoryCounts[NotificationCategory.SAMPLE_MANAGEMENT] || 0 },
            { category: NotificationCategory.COLLABORATION, label: 'Collaboration', icon: 'pi pi-users', color: '#06b6d4', count: categoryCounts[NotificationCategory.COLLABORATION] || 0 },
        ];
    }

    selectCategory(category: NotificationCategory | 'all'): void {
        this.selectedCategory = category;
        this.currentPage = 0;
        // Clear search when changing category
        this.searchQuery = '';
        this.searchQuerySignal.set('');
        this.applyFilter();
    }

    applyFilter(): void {
        // Update signals to trigger computed re-evaluation
        this.selectedCategorySignal.set(this.selectedCategory);
        this.selectedFilterSignal.set(this.selectedFilter);
        this.selectedPrioritySignal.set(this.selectedPriority);
        
        // Don't update search signal here - search is handled separately via searchSubject
        // Only reload notifications if we're not in search mode
        if (!this.searchQuery) {
            this.loadNotifications();
        }
    }

    /**
     * Load next page of notifications (infinite scroll)
     */
    loadMore(): void {
        if (!this.hasMorePages() || this.loadingMore()) {
            return;
        }
        
        this.loadingMore.set(true);
        const nextPage = this.currentPageSignal() + 1;
        
        // Build query params with filters
        const queryParams: any = {
            page: nextPage,
            limit: this.pageSize,
            isArchived: this.activeView() === 'archived' ? 'true' : 'false'
        };

        // Add filters if applied
        if (this.selectedCategory !== 'all') {
            queryParams.category = this.selectedCategory;
        }
        if (this.selectedPriority !== 'all') {
            queryParams.priority = this.selectedPriority;
        }
        if (this.selectedFilter === 'unread') {
            queryParams.isRead = 'false';
        } else if (this.selectedFilter === 'read') {
            queryParams.isRead = 'true';
        }

        this.notificationsService
            .loadNotifications(queryParams)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (newNotifications: Notification[]) => {
                    // Append new notifications to existing ones
                    this.localNotificationsSignal.update((current: Notification[]) => [...current, ...newNotifications]);
                    
                    // Update pagination state
                    this.currentPageSignal.set(nextPage);
                    this.currentPage = nextPage;
                    this.hasMorePages.set(newNotifications.length >= this.pageSize);
                    
                    this.loadingMore.set(false);
                },
                error: (error: unknown) => {
                    console.error('Error loading more notifications:', error);
                    this.loadingMore.set(false);
                    this.hasMorePages.set(false);
                },
            });
    }

    onSearchChange(query: string): void {
        this.searchSubject.next(query);
    }

    clearSearch(): void {
        this.searchQuery = '';
        this.searchQuerySignal.set('');
        // Trigger search subject to reload notifications
        this.searchSubject.next('');
    }

    markAllAsRead(): void {
        this.notificationsService.markAllAsRead().subscribe({
            next: () => {
                this.messageService.add({
                    severity: 'success',
                    summary: 'Success',
                    detail: 'All notifications marked as read',
                    life: 3000
                });
                this.loadNotifications();
                this.loadStats();
            },
            error: (error: unknown) => {
                console.error('Error marking all as read:', error);
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to mark all as read',
                    life: 3000
                });
            },
        });
    }

    switchView(view: 'inbox' | 'archived'): void {
        if (this.activeView() === view) return;
        this.activeView.set(view);
        this.searchQuery = '';
        this.searchQuerySignal.set('');
        this.loadNotifications();
    }

    archiveNotification(notification: Notification, event: Event): void {
        event.stopPropagation();
        this.notificationsService.archiveNotification(notification.id).subscribe({
            next: () => {
                // Remove from local list immediately
                this.localNotificationsSignal.update((current: Notification[]) =>
                    current.filter((n: Notification) => n.id !== notification.id)
                );
                this.messageService.add({
                    severity: 'info',
                    summary: 'Archived',
                    detail: 'Notification archived',
                    life: 2000
                });
                this.loadStats();
            },
            error: (error: unknown) => {
                console.error('Error archiving notification:', error);
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to archive notification',
                    life: 2000
                });
            },
        });
    }

    archiveAllNotifications(): void {
        this.confirmationService.confirm({
            message: 'Archive all notifications? They can be viewed in the Archived tab.',
            header: 'Archive All Notifications',
            icon: 'pi pi-inbox',
            acceptLabel: 'Archive All',
            rejectLabel: 'Cancel',
            acceptButtonStyleClass: 'p-button-rounded',
            rejectButtonStyleClass: 'p-button-text p-button-rounded',
            accept: () => {
                this.notificationsService.archiveAllNotifications().subscribe({
                    next: () => {
                        this.messageService.add({
                            severity: 'info',
                            summary: 'Archived',
                            detail: 'All notifications have been archived',
                            life: 3000
                        });
                        this.loadNotifications();
                        this.loadStats();
                    },
                    error: (error: unknown) => {
                        console.error('Error archiving all notifications:', error);
                        this.messageService.add({
                            severity: 'error',
                            summary: 'Error',
                            detail: 'Failed to archive notifications',
                            life: 3000
                        });
                    },
                });
            },
        });
    }

    markAsRead(notification: Notification, event: Event): void {
        event.stopPropagation();
        this.notificationsService.markAsRead(notification.id).subscribe({
            next: () => {
                this.messageService.add({
                    severity: 'success',
                    summary: 'Marked as read',
                    life: 2000
                });
                this.loadNotifications();
                this.loadStats();
            },
            error: (error: unknown) => {
                console.error('Error marking notification as read:', error);
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to mark as read',
                    life: 2000
                });
            },
        });
    }

    deleteAllNotifications(): void {
        const isArchivedView = this.activeView() === 'archived';
        const viewLabel = isArchivedView ? 'archived' : 'inbox';
        this.confirmationService.confirm({
            message: `Are you sure you want to delete all ${viewLabel} notifications? This action cannot be undone.`,
            header: 'Delete All Notifications',
            icon: 'pi pi-exclamation-triangle',
            acceptLabel: 'Delete All',
            rejectLabel: 'Cancel',
            acceptButtonStyleClass: 'p-button-danger p-button-rounded',
            rejectButtonStyleClass: 'p-button-text p-button-rounded',
            accept: () => {
                const isArchivedParam = isArchivedView ? 'true' : 'false';
                this.notificationsService.deleteAllNotifications(isArchivedParam).subscribe({
                    next: () => {
                        this.messageService.add({
                            severity: 'info',
                            summary: 'Deleted',
                            detail: `All ${viewLabel} notifications have been removed`,
                            life: 3000
                        });
                        this.loadNotifications();
                        this.loadStats();
                    },
                    error: (error: unknown) => {
                        console.error('Error deleting all notifications:', error);
                        this.messageService.add({
                            severity: 'error',
                            summary: 'Error',
                            detail: 'Failed to delete notifications',
                            life: 3000
                        });
                    },
                });
            },
        });
    }

    deleteNotification(notification: Notification, event: Event): void {
        event.stopPropagation();
        this.confirmationService.confirm({
            target: event.target as EventTarget,
            message: 'Delete this notification?',
            icon: 'pi pi-exclamation-triangle',
            acceptLabel: 'Delete',
            rejectLabel: 'Cancel',
            acceptButtonStyleClass: 'p-button-danger p-button-rounded',
            rejectButtonStyleClass: 'p-button-text p-button-rounded',
            accept: () => {
                this.notificationsService.deleteNotification(notification.id).subscribe({
                    next: () => {
                        this.messageService.add({
                            severity: 'info',
                            summary: 'Deleted',
                            detail: 'Notification removed',
                            life: 2000
                        });
                        this.loadNotifications();
                        this.loadStats();
                    },
                    error: (error: unknown) => {
                        console.error('Error deleting notification:', error);
                        this.messageService.add({
                            severity: 'error',
                            summary: 'Error',
                            detail: 'Failed to delete notification',
                            life: 2000
                        });
                    },
                });
            },
        });
    }

    handleNotificationClick(notification: Notification): void {
        this.selectedNotification = notification;
        this.isDetailVisible = true;
        
        if (!notification.isRead) {
            this.notificationsService.markAsRead(notification.id).subscribe({
                next: () => {
                    this.loadNotifications();
                    this.loadStats();
                },
                error: (error: unknown) => {
                    console.error('Error marking notification as read:', error);
                },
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

    viewSecurityDashboard(): void {
        this.router.navigate(['/notifications/security']);
    }

    getUrgentCount(): number {
        return (this.stats().byPriority && this.stats().byPriority['urgent']) || 0;
    }

    getSecurityCount(): number {
        return this.stats().byCategory?.[NotificationCategory.SYSTEM_SECURITY] || 0;
    }

    getNotificationIcon(type: NotificationType): string {
        return NotificationHelpers.getNotificationIcon(type);
    }

    getPrioritySeverity(priority: string): 'success' | 'info' | 'warning' | 'danger' {
        // Map to PrimeNG's severity values
        const severity = NotificationHelpers.getPrioritySeverity(priority);
        const severityMap: Record<string, 'success' | 'info' | 'warning' | 'danger'> = {
            danger: 'danger',
            warning: 'warning',
            info: 'info',
            success: 'success',
            secondary: 'info',
        };
        return severityMap[severity] || 'info';
    }

    getCategoryLabel(category: NotificationCategory): string {
        return category.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
    }

    getTimeAgo(date: Date): string {
        return NotificationHelpers.getTimeAgo(date);
    }
}

