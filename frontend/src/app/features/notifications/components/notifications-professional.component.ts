import { Component, inject, OnInit, DestroyRef, signal, computed, ViewChild, ElementRef, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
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
                <div class="relative search-container">
                    <i class="pi pi-search search-icon"></i>
                    <input
                        type="text"
                        [(ngModel)]="searchQuery"
                        (ngModelChange)="onSearchChange($event)"
                        placeholder="Search notifications..."
                        class="search-input"
                    />
                    @if (searchQuery) {
                        <button class="clear-search" (click)="clearSearch()">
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
                @if (unreadCount() > 0) {
                    <p-button
                        label="Mark All Read"
                        icon="pi pi-check-circle"
                        styleClass="mark-all-read-btn"
                        [rounded]="true"
                        (click)="markAllAsRead()"
                    />
                }
            </div>
        </qc-header>

        <div class="notifications-container">
            <!-- Elegant Stats Cards -->
            <div class="stats-grid">
                <div class="stat-card" data-type="total">
                    <div class="stat-icon-wrapper">
                        <div class="stat-icon">
                            <i class="pi pi-bell"></i>
                        </div>
                        <div class="stat-pulse"></div>
                    </div>
                    <div class="stat-content">
                        <div class="stat-label">Total Notifications</div>
                        <div class="stat-value">{{ stats().total }}</div>
                        <div class="stat-trend">All time</div>
                    </div>
                </div>

                <div class="stat-card" data-type="unread">
                    <div class="stat-icon-wrapper">
                        <div class="stat-icon">
                            <i class="pi pi-envelope"></i>
                        </div>
                        @if (stats().unread > 0) {
                            <div class="stat-pulse"></div>
                        }
                    </div>
                    <div class="stat-content">
                        <div class="stat-label">Unread</div>
                        <div class="stat-value">{{ stats().unread }}</div>
                        <div class="stat-trend">Needs attention</div>
                    </div>
                </div>

                <div class="stat-card" data-type="urgent">
                    <div class="stat-icon-wrapper">
                        <div class="stat-icon">
                            <i class="pi pi-exclamation-triangle"></i>
                        </div>
                        @if (getUrgentCount() > 0) {
                            <div class="stat-pulse"></div>
                        }
                    </div>
                    <div class="stat-content">
                        <div class="stat-label">Urgent</div>
                        <div class="stat-value">{{ getUrgentCount() }}</div>
                        <div class="stat-trend">High priority</div>
                    </div>
                </div>

                <div class="stat-card" data-type="security">
                    <div class="stat-icon-wrapper">
                        <div class="stat-icon">
                            <i class="pi pi-shield"></i>
                        </div>
                    </div>
                    <div class="stat-content">
                        <div class="stat-label">Security</div>
                        <div class="stat-value">{{ getSecurityCount() }}</div>
                        <div class="stat-trend">
                            <a (click)="viewSecurityDashboard()" class="stat-link">View dashboard →</a>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Professional Filter Bar -->
            <div class="filter-bar">
                <div class="filter-bar-content">
                    <!-- Category Tabs -->
                    <div class="category-tabs">
                        @for (tab of categoryTabs; track tab.category) {
                            <button
                                class="category-tab"
                                [class.active]="selectedCategory === tab.category"
                                [attr.data-category]="tab.category"
                                (click)="selectCategory(tab.category)"
                            >
                                <span class="tab-icon" [style.color]="tab.color">
                                    <i [class]="tab.icon"></i>
                                </span>
                                <span class="tab-label">{{ tab.label }}</span>
                                @if (tab.count > 0) {
                                    <span class="tab-badge">{{ tab.count }}</span>
                                }
                            </button>
                        }
                    </div>

                    <!-- Filter Controls -->
                    <div class="filter-actions">
                        <div class="filter-group">
                            <label class="filter-label">Status</label>
                            <p-dropdown
                                [(ngModel)]="selectedFilter"
                                [options]="filterOptions"
                                optionLabel="label"
                                optionValue="value"
                                (onChange)="applyFilter()"
                                styleClass="filter-dropdown"
                                [style]="{ 'min-width': '130px' }"
                            />
                        </div>
                        <div class="filter-group">
                            <label class="filter-label">Priority</label>
                            <p-dropdown
                                [(ngModel)]="selectedPriority"
                                [options]="priorityOptions"
                                optionLabel="label"
                                optionValue="value"
                                (onChange)="applyFilter()"
                                styleClass="filter-dropdown"
                                [style]="{ 'min-width': '130px' }"
                            />
                        </div>
                    </div>
                </div>
            </div>

            <!-- Notifications List with Time Grouping -->
            <div class="notifications-main">
                @if (loading()) {
                    <div class="skeleton-container">
                        @for (item of [1,2,3,4,5]; track item) {
                            <div class="skeleton-card">
                                <p-skeleton shape="circle" size="3rem" />
                                <div class="skeleton-content">
                                    <p-skeleton width="60%" height="1.2rem" />
                                    <p-skeleton width="90%" height="0.9rem" styleClass="mt-2" />
                                    <p-skeleton width="40%" height="0.8rem" styleClass="mt-2" />
                                </div>
                            </div>
                        }
                    </div>
                } @else if (isSearching()) {
                    <div class="empty-state">
                        <div class="empty-icon searching">
                            <i class="pi pi-spin pi-spinner"></i>
                        </div>
                        <h3 class="empty-title">Searching...</h3>
                        <p class="empty-subtitle">Finding relevant notifications</p>
                    </div>
                } @else if (notificationGroups().length === 0) {
                    <div class="empty-state">
                        @if (searchQuery) {
                            <div class="empty-icon">
                                <i class="pi pi-search"></i>
                            </div>
                            <h3 class="empty-title">No results found</h3>
                            <p class="empty-subtitle">Try adjusting your search query or filters</p>
                            <button class="empty-action" (click)="clearSearch()">
                                Clear search
                            </button>
                        } @else {
                            <div class="empty-icon success">
                                <i class="pi pi-check-circle"></i>
                            </div>
                            <h3 class="empty-title">You're all caught up!</h3>
                            <p class="empty-subtitle">No new notifications at the moment</p>
                        }
                    </div>
                } @else {
                    @for (group of notificationGroups(); track group.label) {
                        <div class="notification-group">
                            <div class="group-header">
                                <span class="group-label">{{ group.label }}</span>
                                <span class="group-count">{{ group.notifications.length }}</span>
                            </div>

                            <div class="notification-cards">
                                @for (notification of group.notifications; track notification.id) {
                                    <div
                                        class="notification-card-pro"
                                        [class.unread]="!notification.isRead"
                                        [attr.data-priority]="notification.priority"
                                        (click)="handleNotificationClick(notification)"
                                    >
                                        <div class="card-accent"></div>
                                        
                                        <div class="card-icon" [attr.data-priority]="notification.priority">
                                            <i [class]="getNotificationIcon(notification.type)"></i>
                                        </div>

                                        <div class="card-content">
                                            <div class="card-header">
                                                <h4 class="card-title">
                                                    {{ notification.title }}
                                                    @if (!notification.isRead) {
                                                        <span class="unread-dot"></span>
                                                    }
                                                </h4>
                                                <p-tag
                                                    [value]="notification.priority"
                                                    [severity]="getPrioritySeverity(notification.priority)"
                                                    [rounded]="true"
                                                    styleClass="priority-tag"
                                                />
                                            </div>

                                            <p class="card-message">{{ notification.message }}</p>

                                            <div class="card-meta">
                                                <span class="meta-item">
                                                    <i class="pi pi-clock"></i>
                                                    {{ getTimeAgo(notification.createdAt) }}
                                                </span>
                                                <span class="meta-item">
                                                    <i class="pi pi-tag"></i>
                                                    {{ getCategoryLabel(notification.category) }}
                                                </span>
                                                @if (notification.metadata && notification.metadata['ipAddress']) {
                                                    <span class="meta-item">
                                                        <i class="pi pi-map-marker"></i>
                                                        {{ notification.metadata['ipAddress'] }}
                                                    </span>
                                                }
                                            </div>
                                        </div>

                                        <div class="card-actions">
                                            @if (!notification.isRead) {
                                                <button
                                                    class="action-btn"
                                                    pTooltip="Mark as read"
                                                    tooltipPosition="left"
                                                    (click)="markAsRead(notification, $event)"
                                                >
                                                    <i class="pi pi-check"></i>
                                                </button>
                                            }
                                            <button
                                                class="action-btn danger"
                                                pTooltip="Delete"
                                                tooltipPosition="left"
                                                (click)="deleteNotification(notification, $event)"
                                            >
                                                <i class="pi pi-trash"></i>
                                            </button>
                                        </div>
                                    </div>
                                }
                            </div>
                        </div>
                    }

                    <!-- Infinite scroll trigger -->
                    @if (hasMorePages()) {
                        <div class="load-more-section" #loadMoreTrigger>
                            @if (loadingMore()) {
                                <div class="loading-more">
                                    <i class="pi pi-spin pi-spinner"></i>
                                    <span>Loading more notifications...</span>
                                </div>
                            } @else {
                                <button class="load-more-btn" (click)="loadMore()">
                                    <span>Load More Notifications</span>
                                    <i class="pi pi-arrow-down"></i>
                                </button>
                            }
                        </div>
                    }
                    
                    @if (!hasMorePages() && allNotifications().length > 0) {
                        <div class="end-of-list">
                            <i class="pi pi-check-circle"></i>
                            <span>You've reached the end</span>
                        </div>
                    }
                }
            </div>
        </div>

        <p-confirmDialog styleClass="confirm-dialog-custom" />
        <p-toast position="top-right" />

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
            min-height: 100vh;
            background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
        }

        .notifications-container {
            padding: 2.5rem;
            max-width: 1400px;
            margin: 0 auto;
        }

        /* Elegant Stats Grid */
        .stats-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
            gap: 1.5rem;
            margin-bottom: 2rem;
        }

        .stat-card {
            background: white;
            border-radius: 16px;
            padding: 1.75rem;
            display: flex;
            align-items: center;
            gap: 1.25rem;
            border: 1px solid #e2e8f0;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
            transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
            position: relative;
            overflow: hidden;
        }

        .stat-card::before {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            height: 3px;
            opacity: 0;
            transition: opacity 0.3s ease;
        }

        .stat-card[data-type="total"]::before { background: linear-gradient(90deg, #64748b, #475569); }
        .stat-card[data-type="unread"]::before { background: linear-gradient(90deg, #84cc16, #65a30d); }
        .stat-card[data-type="urgent"]::before { background: linear-gradient(90deg, #ef4444, #dc2626); }
        .stat-card[data-type="security"]::before { background: linear-gradient(90deg, #3b82f6, #2563eb); }

        .stat-card:hover {
            transform: translateY(-4px);
            box-shadow: 0 12px 24px rgba(0, 0, 0, 0.08);
            border-color: transparent;
        }

        .stat-card:hover::before {
            opacity: 1;
        }

        .stat-icon-wrapper {
            position: relative;
            flex-shrink: 0;
        }

        .stat-icon {
            width: 56px;
            height: 56px;
            border-radius: 14px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 1.5rem;
            position: relative;
            z-index: 1;
        }

        .stat-card[data-type="total"] .stat-icon {
            background: linear-gradient(135deg, #f1f5f9, #e2e8f0);
            color: #64748b;
        }

        .stat-card[data-type="unread"] .stat-icon {
            background: linear-gradient(135deg, #ecfccb, #d9f99d);
            color: #65a30d;
        }

        .stat-card[data-type="urgent"] .stat-icon {
            background: linear-gradient(135deg, #fee2e2, #fecaca);
            color: #dc2626;
        }

        .stat-card[data-type="security"] .stat-icon {
            background: linear-gradient(135deg, #dbeafe, #bfdbfe);
            color: #2563eb;
        }

        .stat-pulse {
            position: absolute;
            inset: -4px;
            border-radius: 16px;
            background: inherit;
            opacity: 0.3;
            animation: statPulse 2s ease-in-out infinite;
        }

        @keyframes statPulse {
            0%, 100% { transform: scale(1); opacity: 0.3; }
            50% { transform: scale(1.1); opacity: 0; }
        }

        .stat-content {
            flex: 1;
        }

        .stat-label {
            font-size: 0.875rem;
            color: #64748b;
            font-weight: 500;
            margin-bottom: 0.5rem;
        }

        .stat-value {
            font-size: 2rem;
            font-weight: 700;
            color: #0f172a;
            line-height: 1;
            margin-bottom: 0.5rem;
        }

        .stat-trend {
            font-size: 0.8125rem;
            color: #94a3b8;
        }

        .stat-link {
            color: #84cc16;
            font-weight: 600;
            cursor: pointer;
            transition: color 0.2s;
        }

        .stat-link:hover {
            color: #65a30d;
        }

        /* Professional Filter Bar */
        .filter-bar {
            background: white;
            border-radius: 12px;
            margin-bottom: 2rem;
            border: 1px solid #e2e8f0;
            box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
            overflow: visible;
            position: relative;
            z-index: 10;
        }

        .filter-bar-content {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 0.5rem 0.75rem;
            gap: 1.5rem;
            position: relative;
        }

        /* Category Tabs */
        .category-tabs {
            display: flex;
            align-items: center;
            gap: 0.25rem;
            flex: 1;
            overflow-x: auto;
            scrollbar-width: none;
            -webkit-overflow-scrolling: touch;
        }

        .category-tabs::-webkit-scrollbar {
            display: none;
        }

        .category-tab {
            padding: 0.625rem 1rem;
            border: none;
            background: transparent;
            color: #64748b;
            font-size: 0.875rem;
            font-weight: 500;
            cursor: pointer;
            display: flex;
            align-items: center;
            gap: 0.5rem;
            border-radius: 8px;
            transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
            white-space: nowrap;
            position: relative;
        }

        .category-tab::after {
            content: '';
            position: absolute;
            bottom: 0;
            left: 0.5rem;
            right: 0.5rem;
            height: 2px;
            background: currentColor;
            opacity: 0;
            transform: scaleX(0);
            transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
        }

        .category-tab:hover {
            background: #f8fafc;
            color: #475569;
        }

        .category-tab.active {
            color: #84cc16;
            font-weight: 600;
        }

        .category-tab.active::after {
            opacity: 1;
            transform: scaleX(1);
        }

        .tab-icon {
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 1rem;
            transition: transform 0.2s ease;
        }

        .category-tab:hover .tab-icon {
            transform: scale(1.1);
        }

        .tab-label {
            font-size: 0.875rem;
        }

        .tab-badge {
            background: #f1f5f9;
            color: #64748b;
            padding: 0.125rem 0.5rem;
            border-radius: 10px;
            font-size: 0.75rem;
            font-weight: 600;
            min-width: 1.5rem;
            text-align: center;
            transition: all 0.2s ease;
        }

        .category-tab.active .tab-badge {
            background: #ecfccb;
            color: #65a30d;
        }

        /* Filter Actions */
        .filter-actions {
            display: flex;
            align-items: center;
            gap: 1rem;
        }

        .filter-group {
            display: flex;
            align-items: center;
            gap: 0.5rem;
        }

        .filter-label {
            font-size: 0.8125rem;
            color: #64748b;
            font-weight: 500;
            white-space: nowrap;
        }

        ::ng-deep .filter-dropdown {
            border: 1px solid #e2e8f0;
            border-radius: 8px;
            font-size: 0.875rem;
        }

        ::ng-deep .filter-dropdown:not(.p-disabled):hover {
            border-color: #cbd5e1;
        }

        ::ng-deep .filter-dropdown:not(.p-disabled).p-focus {
            border-color: #84cc16;
            box-shadow: 0 0 0 1px #84cc16;
        }

        ::ng-deep .filter-dropdown .p-dropdown-label {
            padding: 0.5rem 0.75rem;
            font-weight: 500;
        }

        ::ng-deep .filter-dropdown .p-dropdown-trigger {
            width: 2rem;
        }

        ::ng-deep .p-dropdown-panel {
            z-index: 1100 !important;
            margin-top: 0.25rem;
            border: 1px solid #e2e8f0;
            box-shadow: 0 10px 25px rgba(0, 0, 0, 0.1), 0 4px 12px rgba(0, 0, 0, 0.05);
            border-radius: 8px;
        }

        ::ng-deep .p-dropdown-panel .p-dropdown-items {
            padding: 0.25rem;
        }

        ::ng-deep .p-dropdown-panel .p-dropdown-item {
            padding: 0.5rem 0.75rem;
            border-radius: 6px;
            margin: 0.125rem 0;
            font-size: 0.875rem;
        }

        ::ng-deep .p-dropdown-panel .p-dropdown-item:hover {
            background: #f8fafc;
        }

        ::ng-deep .p-dropdown-panel .p-dropdown-item.p-highlight {
            background: #ecfccb;
            color: #65a30d;
        }

        /* Search Container */
        .search-container {
            position: relative;
            display: flex;
            align-items: center;
        }

        .search-icon {
            position: absolute;
            left: 1rem;
            color: #94a3b8;
            z-index: 1;
        }

        .search-input {
            width: 320px;
            padding: 0.75rem 1rem 0.75rem 2.75rem;
            border: 1.5px solid #e2e8f0;
            border-radius: 24px;
            font-size: 0.9375rem;
            transition: all 0.25s ease;
            background: white;
        }

        .search-input:focus {
            outline: none;
            border-color: #84cc16;
            box-shadow: 0 0 0 3px rgba(132, 204, 22, 0.1);
        }

        .clear-search {
            position: absolute;
            right: 0.75rem;
            padding: 0.375rem;
            border: none;
            background: #f1f5f9;
            border-radius: 50%;
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: all 0.2s;
        }

        .clear-search:hover {
            background: #e2e8f0;
        }

        /* Notifications Main */
        .notifications-main {
            background: white;
            border-radius: 16px;
            border: 1px solid #e2e8f0;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
            overflow: hidden;
        }

        .notification-group {
            border-bottom: 1px solid #f1f5f9;
        }

        .notification-group:last-child {
            border-bottom: none;
        }

        .group-header {
            padding: 1.25rem 1.5rem;
            background: linear-gradient(135deg, #fafafa 0%, #f8fafc 100%);
            display: flex;
            align-items: center;
            justify-content: space-between;
            border-bottom: 1px solid #f1f5f9;
        }

        .group-label {
            font-size: 0.875rem;
            font-weight: 700;
            color: #475569;
            text-transform: uppercase;
            letter-spacing: 0.05em;
        }

        .group-count {
            background: #e2e8f0;
            color: #64748b;
            padding: 0.25rem 0.625rem;
            border-radius: 12px;
            font-size: 0.75rem;
            font-weight: 700;
        }

        .notification-cards {
            display: flex;
            flex-direction: column;
        }

        /* Professional Notification Card */
        .notification-card-pro {
            display: flex;
            align-items: flex-start;
            gap: 1.25rem;
            padding: 1.5rem;
            cursor: pointer;
            transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
            position: relative;
            border-bottom: 1px solid #f1f5f9;
        }

        .notification-card-pro:last-child {
            border-bottom: none;
        }

        .notification-card-pro:hover {
            background: linear-gradient(90deg, #fafafa 0%, #ffffff 100%);
        }

        .notification-card-pro.unread {
            background: linear-gradient(90deg, rgba(236, 252, 203, 0.15) 0%, rgba(255, 255, 255, 0.8) 100%);
        }

        .notification-card-pro.unread:hover {
            background: linear-gradient(90deg, rgba(236, 252, 203, 0.3) 0%, rgba(255, 255, 255, 0.9) 100%);
        }

        .card-accent {
            position: absolute;
            left: 0;
            top: 0;
            bottom: 0;
            width: 4px;
            opacity: 0;
            transition: opacity 0.3s ease;
        }

        .notification-card-pro:hover .card-accent {
            opacity: 1;
        }

        .notification-card-pro[data-priority="urgent"] .card-accent {
            background: linear-gradient(180deg, #ef4444, #dc2626);
        }

        .notification-card-pro[data-priority="high"] .card-accent {
            background: linear-gradient(180deg, #f59e0b, #d97706);
        }

        .notification-card-pro[data-priority="normal"] .card-accent {
            background: linear-gradient(180deg, #84cc16, #65a30d);
        }

        .card-icon {
            width: 48px;
            height: 48px;
            border-radius: 12px;
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
            font-size: 1.25rem;
            transition: transform 0.3s ease;
        }

        .notification-card-pro:hover .card-icon {
            transform: scale(1.1) rotate(5deg);
        }

        .card-icon[data-priority="urgent"] {
            background: linear-gradient(135deg, #fee2e2, #fecaca);
            color: #dc2626;
        }

        .card-icon[data-priority="high"] {
            background: linear-gradient(135deg, #fef3c7, #fde68a);
            color: #d97706;
        }

        .card-icon[data-priority="normal"] {
            background: linear-gradient(135deg, #ecfccb, #d9f99d);
            color: #65a30d;
        }

        .card-icon[data-priority="low"] {
            background: linear-gradient(135deg, #f1f5f9, #e2e8f0);
            color: #64748b;
        }

        .card-content {
            flex: 1;
            min-width: 0;
        }

        .card-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 1rem;
            margin-bottom: 0.625rem;
        }

        .card-title {
            font-size: 1rem;
            font-weight: 600;
            color: #0f172a;
            margin: 0;
            line-height: 1.5;
            display: flex;
            align-items: center;
            gap: 0.5rem;
        }

        .unread-dot {
            width: 8px;
            height: 8px;
            border-radius: 50%;
            background: #84cc16;
            animation: pulse-dot 2s infinite;
        }

        @keyframes pulse-dot {
            0%, 100% { box-shadow: 0 0 0 0 rgba(132, 204, 22, 0.7); }
            50% { box-shadow: 0 0 0 4px rgba(132, 204, 22, 0); }
        }

        .card-message {
            font-size: 0.9375rem;
            color: #64748b;
            line-height: 1.6;
            margin: 0 0 0.75rem 0;
            display: -webkit-box;
            -webkit-line-clamp: 2;
            -webkit-box-orient: vertical;
            overflow: hidden;
        }

        .card-meta {
            display: flex;
            flex-wrap: wrap;
            gap: 1rem;
        }

        .meta-item {
            display: flex;
            align-items: center;
            gap: 0.375rem;
            font-size: 0.8125rem;
            color: #94a3b8;
        }

        .meta-item i {
            font-size: 0.75rem;
        }

        .card-actions {
            display: flex;
            gap: 0.5rem;
            opacity: 0;
            transition: opacity 0.3s ease;
        }

        .notification-card-pro:hover .card-actions {
            opacity: 1;
        }

        .action-btn {
            width: 36px;
            height: 36px;
            border-radius: 8px;
            border: none;
            background: #f1f5f9;
            color: #64748b;
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: all 0.2s ease;
        }

        .action-btn:hover {
            background: #84cc16;
            color: white;
            transform: scale(1.1);
        }

        .action-btn.danger:hover {
            background: #ef4444;
        }

        /* Empty State */
        .empty-state {
            padding: 5rem 2rem;
            text-align: center;
        }

        .empty-icon {
            width: 96px;
            height: 96px;
            margin: 0 auto 2rem;
            border-radius: 50%;
            background: linear-gradient(135deg, #f1f5f9, #e2e8f0);
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 3rem;
            color: #94a3b8;
        }

        .empty-icon.success {
            background: linear-gradient(135deg, #ecfccb, #d9f99d);
            color: #65a30d;
        }

        .empty-icon.searching {
            background: linear-gradient(135deg, #dbeafe, #bfdbfe);
            color: #2563eb;
        }

        .empty-title {
            font-size: 1.5rem;
            font-weight: 700;
            color: #0f172a;
            margin: 0 0 0.75rem 0;
        }

        .empty-subtitle {
            font-size: 1rem;
            color: #64748b;
            margin: 0 0 1.5rem 0;
        }

        .empty-action {
            padding: 0.75rem 1.5rem;
            border-radius: 24px;
            border: 1.5px solid #e2e8f0;
            background: white;
            color: #64748b;
            font-size: 0.9375rem;
            font-weight: 600;
            cursor: pointer;
            transition: all 0.25s ease;
        }

        .empty-action:hover {
            border-color: #84cc16;
            background: #f7fee7;
            color: #65a30d;
        }

        /* Skeleton Loading */
        .skeleton-container {
            padding: 1.5rem;
            display: flex;
            flex-direction: column;
            gap: 1.5rem;
        }

        .skeleton-card {
            display: flex;
            gap: 1.25rem;
            align-items: flex-start;
        }

        .skeleton-content {
            flex: 1;
        }

        /* Load More */
        .load-more-section {
            padding: 2rem;
            text-align: center;
            border-top: 1px solid #f1f5f9;
        }

        .load-more-btn {
            padding: 0.875rem 2rem;
            border-radius: 24px;
            border: 1.5px solid #e2e8f0;
            background: white;
            color: #64748b;
            font-size: 0.9375rem;
            font-weight: 600;
            cursor: pointer;
            display: inline-flex;
            align-items: center;
            gap: 0.75rem;
            transition: all 0.3s ease;
        }

        .load-more-btn:hover {
            border-color: #84cc16;
            background: linear-gradient(135deg, #84cc16, #65a30d);
            color: white;
            transform: translateY(-2px);
            box-shadow: 0 8px 16px rgba(132, 204, 22, 0.3);
        }

        .loading-more {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 0.75rem;
            padding: 1.5rem;
            color: #64748b;
            font-size: 0.9375rem;
        }

        .loading-more i {
            font-size: 1.25rem;
            color: #84cc16;
        }

        .end-of-list {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 0.75rem;
            padding: 2rem;
            color: #94a3b8;
            font-size: 0.875rem;
            border-top: 1px solid #f1f5f9;
        }

        .end-of-list i {
            color: #84cc16;
            font-size: 1.125rem;
        }

        ::ng-deep .priority-tag {
            font-size: 0.6875rem !important;
            padding: 0.25rem 0.625rem !important;
            font-weight: 700 !important;
            line-height: 1 !important;
            display: inline-flex !important;
            align-items: center !important;
            flex-shrink: 0 !important;
        }

        ::ng-deep .mark-all-read-btn {
            background: #1e293b !important;
            border-color: #1e293b !important;
            color: white !important;
        }

        ::ng-deep .mark-all-read-btn:hover {
            background: #334155 !important;
            border-color: #334155 !important;
        }

        ::ng-deep .compact-dropdown {
            border-radius: 24px !important;
        }

        @media (max-width: 768px) {
            .notifications-container {
                padding: 1.25rem;
            }

            .stats-grid {
                grid-template-columns: 1fr;
            }

            .filter-bar-content {
                flex-direction: column;
                align-items: stretch;
                padding: 0.75rem;
            }

            .category-tabs {
                padding: 0.5rem 0;
                border-bottom: 1px solid #f1f5f9;
            }

            .filter-actions {
                width: 100%;
                justify-content: space-between;
            }

            .filter-group {
                flex: 1;
            }

            .search-input {
                width: 100%;
            }
        }

        /* Tablet Adjustments */
        @media (max-width: 1024px) and (min-width: 769px) {
            .category-tabs {
                max-width: 60%;
            }
        }
    `],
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
    filteredNotifications = computed(() => {
        let filtered = [...this.allNotifications()];
        
        // Category filter
        const category = this.selectedCategorySignal();
        if (category !== 'all') {
            filtered = filtered.filter((n: Notification) => n.category === category);
        }
        
        // Read/Unread filter
        const readFilter = this.selectedFilterSignal();
        if (readFilter === 'unread') {
            filtered = filtered.filter((n: Notification) => !n.isRead);
        } else if (readFilter === 'read') {
            filtered = filtered.filter((n: Notification) => n.isRead);
        }
        
        // Priority filter
        const priority = this.selectedPrioritySignal();
        if (priority !== 'all') {
            filtered = filtered.filter((n: Notification) => n.priority === priority);
        }
        
        // Search filter
        const query = this.searchQuerySignal().toLowerCase();
        if (query) {
            filtered = filtered.filter((n: Notification) => 
                n.title.toLowerCase().includes(query) || 
                n.message.toLowerCase().includes(query)
            );
        }
        
        return filtered;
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

    private searchSubject = new Subject<string>();
    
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
                    this.isSearching.set(true);
                    // Update search signal - the computed filteredNotifications will auto-update
                    this.searchQuerySignal.set(query);
                    this.applyFilter();
                    this.isSearching.set(false);
                },
                error: (error: unknown) => {
                    console.error('Error in search query stream:', error);
                },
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
            limit: this.pageSize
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
        this.applyFilter();
    }

    applyFilter(): void {
        // Update signals to trigger computed re-evaluation
        this.selectedCategorySignal.set(this.selectedCategory);
        this.selectedFilterSignal.set(this.selectedFilter);
        this.selectedPrioritySignal.set(this.selectedPriority);
        this.searchQuerySignal.set(this.searchQuery);
        
        // Reload notifications from backend with new filters
        this.loadNotifications();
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
            limit: this.pageSize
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
        this.applyFilter();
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

