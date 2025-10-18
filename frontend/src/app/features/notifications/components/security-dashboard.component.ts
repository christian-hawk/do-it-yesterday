import { Component, inject, OnInit, DestroyRef, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { NotificationsService } from '@/app/core/services/notifications.service';
import { SecurityEvent, Notification, NotificationCategory } from '@/app/shared/interfaces/notification.interface';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { ChartModule } from 'primeng/chart';
import { CardModule } from 'primeng/card';
import { TimelineModule } from 'primeng/timeline';
import { TabViewModule, TabView, TabPanel } from 'primeng/tabview';

@Component({
    selector: 'qc-security-dashboard',
    standalone: true,
    imports: [
        CommonModule,
        ButtonModule,
        TableModule,
        TagModule,
        TooltipModule,
        ChartModule,
        CardModule,
        TimelineModule,
        TabViewModule,
    ],
    template: `
        <div class="professional-header">
            <div class="header-content-wrapper">
                <div class="header-left">
                    <div class="header-icon-badge">
                        <i class="pi pi-shield"></i>
                    </div>
                    <div class="header-text">
                        <h1 class="header-title">Security Dashboard</h1>
                        <p class="header-subtitle">Real-time security monitoring and threat analysis</p>
                    </div>
                </div>
                <div class="header-right">
                    <div class="status-indicator-pro">
                        <span class="status-pulse" [class.active]="!loading()"></span>
                        <span class="status-text">{{ loading() ? 'Syncing' : 'Live' }}</span>
                    </div>
                    <div class="header-divider"></div>
                    <div class="header-actions">
                        <button 
                            class="header-btn"
                            (click)="refreshData()"
                            [disabled]="loading()"
                            pTooltip="Refresh data"
                            tooltipPosition="bottom"
                        >
                            <i class="pi pi-refresh" [class.spinning]="loading()"></i>
                            <span>Refresh</span>
                        </button>
                        <button 
                            class="header-btn primary"
                            (click)="exportReport()"
                            pTooltip="Export security report"
                            tooltipPosition="bottom"
                        >
                            <i class="pi pi-download"></i>
                            <span>Export</span>
                        </button>
                        <button 
                            class="header-btn icon-only"
                            pTooltip="Dashboard settings"
                            tooltipPosition="bottom"
                        >
                            <i class="pi pi-cog"></i>
                        </button>
                    </div>
                </div>
            </div>
        </div>

        <div class="security-dashboard">
            <!-- Enhanced Stats Overview -->
            <div class="stats-grid">
                <div class="stat-card critical">
                    <div class="stat-header">
                        <div class="stat-icon-wrapper">
                            <div class="stat-icon">
                                <i class="pi pi-exclamation-triangle"></i>
                            </div>
                            @if (criticalCount > 0) {
                                <div class="stat-pulse"></div>
                            }
                        </div>
                        <div class="stat-trend">
                            <span class="trend-value {{ criticalCount > 0 ? 'negative' : 'neutral' }}">
                                @if (criticalCount > 0) {
                                    <i class="pi pi-arrow-up"></i>
                                }
                                {{ criticalCount }}
                            </span>
                        </div>
                    </div>
                    <div class="stat-body">
                        <div class="stat-label">Critical Events</div>
                        <div class="stat-value">{{ criticalCount }}</div>
                        <div class="stat-subtitle">Requires immediate attention</div>
                    </div>
                </div>

                <div class="stat-card warning">
                    <div class="stat-header">
                        <div class="stat-icon-wrapper">
                            <div class="stat-icon">
                                <i class="pi pi-shield"></i>
                            </div>
                        </div>
                        <div class="stat-trend">
                            <span class="trend-value {{ failedLoginsCount > 5 ? 'negative' : 'neutral' }}">
                                {{ failedLoginsCount }}
                            </span>
                        </div>
                    </div>
                    <div class="stat-body">
                        <div class="stat-label">Failed Logins</div>
                        <div class="stat-value">{{ failedLoginsCount }}</div>
                        <div class="stat-subtitle">Last 24 hours</div>
                    </div>
                </div>

                <div class="stat-card info">
                    <div class="stat-header">
                        <div class="stat-icon-wrapper">
                            <div class="stat-icon">
                                <i class="pi pi-key"></i>
                            </div>
                        </div>
                        <div class="stat-trend">
                            <span class="trend-value neutral">
                                {{ permissionChangesCount }}
                            </span>
                        </div>
                    </div>
                    <div class="stat-body">
                        <div class="stat-label">Permission Changes</div>
                        <div class="stat-value">{{ permissionChangesCount }}</div>
                        <div class="stat-subtitle">Monitored activities</div>
                    </div>
                </div>

                <div class="stat-card success">
                    <div class="stat-header">
                        <div class="stat-icon-wrapper">
                            <div class="stat-icon">
                                <i class="pi pi-users"></i>
                            </div>
                        </div>
                        <div class="stat-trend">
                            <span class="trend-value positive">
                                <i class="pi pi-check"></i>
                            </span>
                        </div>
                    </div>
                    <div class="stat-body">
                        <div class="stat-label">Active Sessions</div>
                        <div class="stat-value">{{ activeSessionsCount }}</div>
                        <div class="stat-subtitle">Currently online</div>
                    </div>
                </div>
            </div>

            <!-- Enhanced Tabs -->
            <p-tabView styleClass="security-tabs">
                <!-- Security Events Stream -->
                <p-tabPanel header="Live Event Stream" leftIcon="pi pi-bolt">
                    <div class="content-card">
                        <div class="card-header">
                            <div class="header-content">
                                <div class="header-icon">
                                    <i class="pi pi-bolt"></i>
                                </div>
                                <div>
                                    <h3 class="header-title">Real-Time Security Events</h3>
                                    <p class="header-subtitle">Monitoring all security-related activities across the system</p>
                                </div>
                            </div>
                            <div class="header-actions">
                                <button class="icon-btn">
                                    <i class="pi pi-filter"></i>
                                </button>
                                <button class="icon-btn">
                                    <i class="pi pi-search"></i>
                                </button>
                            </div>
                        </div>

                        @if (securityEvents.length === 0) {
                            <div class="empty-state">
                                <div class="empty-icon">
                                    <i class="pi pi-shield"></i>
                                </div>
                                <h3 class="empty-title">All Clear</h3>
                                <p class="empty-subtitle">No security events to display. System is secure.</p>
                            </div>
                        } @else {
                            <div class="timeline-container">
                                <p-timeline [value]="securityEvents" align="left" styleClass="security-timeline">
                                    <ng-template pTemplate="marker" let-event>
                                        <div class="event-marker" [attr.data-severity]="event.severity">
                                            <i class="pi pi-circle-fill"></i>
                                        </div>
                                    </ng-template>
                                    <ng-template pTemplate="content" let-event>
                                        <div class="event-card" [attr.data-severity]="event.severity">
                                            <div class="event-header">
                                                <div class="event-header-content">
                                                    <div class="event-icon-wrapper">
                                                        <div class="event-icon">
                                                            <i class="pi pi-shield"></i>
                                                        </div>
                                                    </div>
                                                    <div class="event-main">
                                                        <div class="event-title-row">
                                                            <h4 class="event-title">{{ event.description }}</h4>
                                                            <p-tag
                                                                [value]="event.severity.toUpperCase()"
                                                                [severity]="getSeverityStyle(event.severity)"
                                                                styleClass="event-severity-tag"
                                                            />
                                                        </div>
                                                        <div class="event-meta">
                                                            @if (event.userEmail) {
                                                                <div class="meta-item">
                                                                    <i class="pi pi-user"></i>
                                                                    <span>{{ event.userEmail }}</span>
                                                                </div>
                                                            }
                                                            @if (event.ipAddress) {
                                                                <div class="meta-item">
                                                                    <i class="pi pi-globe"></i>
                                                                    <span>{{ event.ipAddress }}</span>
                                                                </div>
                                                            }
                                                            @if (event.location) {
                                                                <div class="meta-item">
                                                                    <i class="pi pi-map-marker"></i>
                                                                    <span>{{ event.location }}</span>
                                                                </div>
                                                            }
                                                            <div class="meta-item">
                                                                <i class="pi pi-clock"></i>
                                                                <span>{{ getTimeAgo(event.timestamp) }}</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                                <div class="event-actions">
                                                @if (event.relatedNotificationId) {
                                                    <button class="action-btn primary" pTooltip="View Notification" (click)="viewNotification(event.relatedNotificationId)">
                                                        <i class="pi pi-bell"></i>
                                                    </button>
                                                }
                                                <button class="action-btn" pTooltip="View Details" (click)="viewEventDetails(event)">
                                                    <i class="pi pi-eye"></i>
                                                </button>
                                            </div>
                                        </div>
                                        @if (event.details && getDetailsEntries(event.details).length > 0) {
                                            <div class="event-details">
                                                <div class="details-label">Event Details</div>
                                                <div class="details-grid">
                                                    @for (detail of getDetailsEntries(event.details); track detail[0]) {
                                                        <div class="detail-item">
                                                            <span class="detail-key">{{ formatKey(detail[0]) }}</span>
                                                            <span class="detail-value">{{ detail[1] }}</span>
                                                        </div>
                                                    }
                                                </div>
                                            </div>
                                        }
                                    </div>
                                </ng-template>
                            </p-timeline>
                            </div>
                        }
                    </div>
                </p-tabPanel>

                <!-- Security Notifications -->
                <p-tabPanel header="Security Notifications" leftIcon="pi pi-bell">
                    <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc bg-white">
                        @if (securityNotifications.length === 0) {
                            <div class="text-center py-16 px-4">
                                <i class="pi pi-inbox text-6xl text-gray-300 mb-4"></i>
                                <h3 class="text-xl font-semibold mb-2 opacity-70">No security notifications</h3>
                            </div>
                        } @else {
                            @for (notification of securityNotifications; track notification.id) {
                                <div
                                    class="notification-item flex items-start gap-4 p-5 border-b-1 border-neutral-150 cursor-pointer transition-all duration-200 hover:bg-gray-50"
                                    [class.bg-blue-50]="!notification.isRead"
                                    (click)="viewNotification(notification.id)"
                                >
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
                                            class="pi pi-shield text-lg"
                                            [class.text-red-600]="notification.priority === 'urgent'"
                                            [class.text-orange-600]="notification.priority === 'high'"
                                            [class.text-lime-600]="notification.priority === 'normal'"
                                            [class.text-gray-600]="notification.priority === 'low'"
                                        ></i>
                                    </div>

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
                                            @if (notification.metadata && notification.metadata['ipAddress']) {
                                                <span class="flex items-center gap-1">
                                                    <i class="pi pi-globe"></i>
                                                    {{ notification.metadata['ipAddress'] }}
                                                </span>
                                            }
                                        </div>
                                    </div>

                                    <i class="pi pi-chevron-right opacity-50"></i>
                                </div>
                            }
                        }
                    </div>
                </p-tabPanel>

                <!-- Event Analysis -->
                <p-tabPanel header="Event Analysis" leftIcon="pi pi-chart-line">
                    <div class="analytics-container">
                        <!-- Analytics Header -->
                        <div class="analytics-header">
                            <div class="header-content">
                                <div class="header-icon">
                                    <i class="pi pi-chart-bar"></i>
                                </div>
                                <div>
                                    <h3 class="header-title">Security Analytics Dashboard</h3>
                                    <p class="header-subtitle">Visual insights into security event patterns and trends</p>
                                </div>
                            </div>
                            <div class="time-selector">
                                <button class="time-btn active">Today</button>
                                <button class="time-btn">7 Days</button>
                                <button class="time-btn">30 Days</button>
                                <button class="time-btn">All Time</button>
                            </div>
                        </div>

                        <!-- Charts Grid -->
                        <div class="charts-grid">
                            <!-- Severity Chart -->
                            <div class="chart-card">
                                <div class="chart-header">
                                    <div class="chart-title-section">
                                        <div class="chart-icon severity-icon">
                                            <i class="pi pi-shield"></i>
                                        </div>
                                        <div>
                                            <h4 class="chart-title">Events by Severity</h4>
                                            <p class="chart-subtitle">Security event distribution by severity level</p>
                                        </div>
                                    </div>
                                    <button class="chart-action-btn">
                                        <i class="pi pi-ellipsis-v"></i>
                                    </button>
                                </div>
                                <div class="chart-body">
                                    <p-chart type="doughnut" [data]="severityChartData" [options]="severityChartOptions" styleClass="severity-chart" />
                                    <div class="chart-legend-custom">
                                        <div class="legend-item">
                                            <span class="legend-dot critical"></span>
                                            <span class="legend-label">Critical</span>
                                            <span class="legend-value">{{ getCriticalCount() }}</span>
                                        </div>
                                        <div class="legend-item">
                                            <span class="legend-dot high"></span>
                                            <span class="legend-label">High</span>
                                            <span class="legend-value">{{ getHighCount() }}</span>
                                        </div>
                                        <div class="legend-item">
                                            <span class="legend-dot medium"></span>
                                            <span class="legend-label">Medium</span>
                                            <span class="legend-value">{{ getMediumCount() }}</span>
                                        </div>
                                        <div class="legend-item">
                                            <span class="legend-dot low"></span>
                                            <span class="legend-label">Low</span>
                                            <span class="legend-value">{{ getLowCount() }}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!-- Type Chart -->
                            <div class="chart-card">
                                <div class="chart-header">
                                    <div class="chart-title-section">
                                        <div class="chart-icon type-icon">
                                            <i class="pi pi-list"></i>
                                        </div>
                                        <div>
                                            <h4 class="chart-title">Events by Type</h4>
                                            <p class="chart-subtitle">Most common security event categories</p>
                                        </div>
                                    </div>
                                    <button class="chart-action-btn">
                                        <i class="pi pi-ellipsis-v"></i>
                                    </button>
                                </div>
                                <div class="chart-body">
                                    <p-chart type="bar" [data]="typeChartData" [options]="typeChartOptions" styleClass="type-chart" />
                                </div>
                            </div>
                        </div>
                    </div>
                </p-tabPanel>
            </p-tabView>
        </div>
    `,
    styles: [`
        :host {
            display: block;
            background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
            min-height: 100vh;
        }

        /* Professional Header */
        .professional-header {
            background: white;
            border-bottom: 1px solid #e2e8f0;
            box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
            position: relative;
        }

        .header-content-wrapper {
            max-width: 1400px;
            margin: 0 auto;
            padding: 1.5rem 2.5rem;
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 2rem;
        }

        .header-left {
            display: flex;
            align-items: center;
            gap: 1.25rem;
        }

        .header-icon-badge {
            width: 56px;
            height: 56px;
            border-radius: 14px;
            background: linear-gradient(135deg, #fee2e2, #fecaca);
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 1.75rem;
            color: #dc2626;
            box-shadow: 0 4px 12px rgba(239, 68, 68, 0.2);
        }

        .header-text {
            display: flex;
            flex-direction: column;
            gap: 0.25rem;
        }

        .header-title {
            font-size: 1.75rem;
            font-weight: 700;
            color: #0f172a;
            margin: 0;
            line-height: 1;
        }

        .header-subtitle {
            font-size: 0.9375rem;
            color: #64748b;
            margin: 0;
        }

        .header-right {
            display: flex;
            align-items: center;
            gap: 1.5rem;
        }

        .status-indicator-pro {
            display: flex;
            align-items: center;
            gap: 0.625rem;
            padding: 0.625rem 1.25rem;
            background: linear-gradient(135deg, #f8fafc, #f1f5f9);
            border-radius: 24px;
            border: 1px solid #e2e8f0;
        }

        .status-pulse {
            width: 10px;
            height: 10px;
            border-radius: 50%;
            background: #94a3b8;
            position: relative;
        }

        .status-pulse.active {
            background: #10b981;
            animation: pulse-ring 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
        }

        @keyframes pulse-ring {
            0%, 100% {
                box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.7);
            }
            50% {
                box-shadow: 0 0 0 6px rgba(16, 185, 129, 0);
            }
        }

        .status-text {
            font-size: 0.875rem;
            font-weight: 600;
            color: #475569;
            text-transform: uppercase;
            letter-spacing: 0.05em;
        }

        .header-divider {
            width: 1px;
            height: 40px;
            background: linear-gradient(180deg, transparent, #e2e8f0, transparent);
        }

        .header-actions {
            display: flex;
            gap: 0.75rem;
        }

        .header-btn {
            display: flex;
            align-items: center;
            gap: 0.5rem;
            padding: 0.75rem 1.25rem;
            border-radius: 10px;
            border: 1px solid #e2e8f0;
            background: white;
            color: #475569;
            font-size: 0.9375rem;
            font-weight: 500;
            cursor: pointer;
            transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
        }

        .header-btn:hover:not(:disabled) {
            background: #f8fafc;
            border-color: #cbd5e1;
            color: #0f172a;
            transform: translateY(-1px);
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
        }

        .header-btn:active:not(:disabled) {
            transform: translateY(0);
        }

        .header-btn:disabled {
            opacity: 0.5;
            cursor: not-allowed;
        }

        .header-btn.primary {
            background: #1e293b;
            border-color: #1e293b;
            color: white;
            font-weight: 600;
            box-shadow: 0 2px 8px rgba(30, 41, 59, 0.25);
        }

        .header-btn.primary:hover {
            background: #334155;
            border-color: #334155;
            color: white;
            box-shadow: 0 4px 16px rgba(30, 41, 59, 0.35);
        }

        .header-btn.icon-only {
            padding: 0.75rem;
        }

        .header-btn i {
            font-size: 1rem;
        }

        .header-btn i.spinning {
            animation: spin 1s linear infinite;
        }

        @keyframes spin {
            from {
                transform: rotate(0deg);
            }
            to {
                transform: rotate(360deg);
            }
        }

        .security-dashboard {
            padding: 2.5rem;
            max-width: 1400px;
            margin: 0 auto;
        }

        /* Enhanced Stats Grid */
        .stats-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
            gap: 1.5rem;
            margin-bottom: 2rem;
        }

        .stat-card {
            background: white;
            border-radius: 16px;
            padding: 1.5rem;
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
            transition: opacity 0.3s;
        }

        .stat-card.critical::before {
            background: linear-gradient(90deg, #ef4444, #dc2626);
        }

        .stat-card.warning::before {
            background: linear-gradient(90deg, #f59e0b, #d97706);
        }

        .stat-card.info::before {
            background: linear-gradient(90deg, #8b5cf6, #7c3aed);
        }

        .stat-card.success::before {
            background: linear-gradient(90deg, #10b981, #059669);
        }

        .stat-card:hover {
            transform: translateY(-4px);
            box-shadow: 0 12px 24px rgba(0, 0, 0, 0.1);
        }

        .stat-card:hover::before {
            opacity: 1;
        }

        .stat-header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            margin-bottom: 1rem;
        }

        .stat-icon-wrapper {
            position: relative;
        }

        .stat-icon {
            width: 48px;
            height: 48px;
            border-radius: 12px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 1.5rem;
            position: relative;
            z-index: 1;
        }

        .stat-card.critical .stat-icon {
            background: linear-gradient(135deg, #fee2e2, #fecaca);
            color: #dc2626;
        }

        .stat-card.warning .stat-icon {
            background: linear-gradient(135deg, #fef3c7, #fde68a);
            color: #d97706;
        }

        .stat-card.info .stat-icon {
            background: linear-gradient(135deg, #ede9fe, #ddd6fe);
            color: #7c3aed;
        }

        .stat-card.success .stat-icon {
            background: linear-gradient(135deg, #d1fae5, #a7f3d0);
            color: #059669;
        }

        .stat-pulse {
            position: absolute;
            inset: -4px;
            border-radius: 14px;
            background: inherit;
            opacity: 0.3;
            animation: statPulse 2s ease-in-out infinite;
        }

        @keyframes statPulse {
            0%, 100% {
                transform: scale(1);
                opacity: 0.3;
            }
            50% {
                transform: scale(1.1);
                opacity: 0;
            }
        }

        .stat-trend {
            display: flex;
            align-items: center;
        }

        .trend-value {
            padding: 0.25rem 0.625rem;
            border-radius: 12px;
            font-size: 0.75rem;
            font-weight: 700;
            display: flex;
            align-items: center;
            gap: 0.25rem;
        }

        .trend-value.positive {
            background: #d1fae5;
            color: #059669;
        }

        .trend-value.negative {
            background: #fee2e2;
            color: #dc2626;
        }

        .trend-value.neutral {
            background: #f1f5f9;
            color: #64748b;
        }

        .stat-body {
            display: flex;
            flex-direction: column;
            gap: 0.25rem;
        }

        .stat-label {
            font-size: 0.875rem;
            color: #64748b;
            font-weight: 500;
        }

        .stat-value {
            font-size: 2rem;
            font-weight: 700;
            color: #0f172a;
            line-height: 1;
        }

        .stat-subtitle {
            font-size: 0.75rem;
            color: #94a3b8;
        }

        /* Content Cards */
        .content-card {
            background: white;
            border-radius: 16px;
            border: 1px solid #e2e8f0;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
            overflow: hidden;
        }

        .card-header {
            padding: 1.5rem;
            border-bottom: 1px solid #f1f5f9;
            display: flex;
            justify-content: space-between;
            align-items: center;
            background: linear-gradient(135deg, #fafafa 0%, #ffffff 100%);
        }

        .header-content {
            display: flex;
            align-items: center;
            gap: 1rem;
        }

        .header-icon {
            width: 40px;
            height: 40px;
            border-radius: 10px;
            background: linear-gradient(135deg, #ecfccb, #d9f99d);
            color: #65a30d;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 1.25rem;
        }

        .header-title {
            font-size: 1.125rem;
            font-weight: 700;
            color: #0f172a;
            margin: 0;
        }

        .header-subtitle {
            font-size: 0.875rem;
            color: #64748b;
            margin: 0.25rem 0 0 0;
        }

        .header-actions {
            display: flex;
            gap: 0.5rem;
        }

        .icon-btn {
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
        }

        .icon-btn:hover {
            background: #f8fafc;
            border-color: #cbd5e1;
            color: #475569;
        }

        /* Tabs Styling */
        ::ng-deep .security-tabs {
            margin-top: 0;
        }

        ::ng-deep .security-tabs .p-tabview-nav {
            background: white;
            border-radius: 12px 12px 0 0;
            border: 1px solid #e2e8f0;
            border-bottom: none;
            padding: 0.5rem;
        }

        ::ng-deep .security-tabs .p-tabview-nav-link {
            background: transparent;
            border: none;
            color: #64748b;
            padding: 0.75rem 1.25rem;
            border-radius: 8px;
            font-weight: 500;
            transition: all 0.2s;
        }

        ::ng-deep .security-tabs .p-tabview-nav-link:hover {
            background: #f8fafc;
            color: #475569;
        }

        ::ng-deep .security-tabs .p-tabview-nav-link:focus {
            box-shadow: none;
        }

        ::ng-deep .security-tabs .p-highlight .p-tabview-nav-link {
            background: #ecfccb;
            color: #65a30d;
            font-weight: 600;
        }

        ::ng-deep .security-tabs .p-tabview-panels {
            background: transparent;
            padding: 0;
            border: none;
        }

        ::ng-deep .security-tabs .p-tabview-panel {
            padding: 1.5rem 0;
        }

        /* Empty State */
        .empty-state {
            text-align: center;
            padding: 4rem 2rem;
            background: linear-gradient(135deg, #f8fafc 0%, #ffffff 100%);
            border-radius: 12px;
            margin: 1.5rem;
        }

        .empty-icon {
            width: 80px;
            height: 80px;
            border-radius: 50%;
            background: linear-gradient(135deg, #d1fae5, #a7f3d0);
            display: flex;
            align-items: center;
            justify-content: center;
            margin: 0 auto 1.5rem;
            font-size: 2rem;
            color: #059669;
        }

        .empty-title {
            font-size: 1.5rem;
            font-weight: 700;
            color: #0f172a;
            margin-bottom: 0.5rem;
        }

        .empty-subtitle {
            font-size: 1rem;
            color: #64748b;
        }

        /* Timeline Container */
        .timeline-container {
            padding: 2rem 1.5rem;
        }

        ::ng-deep .security-timeline {
            padding: 0;
        }

        ::ng-deep .security-timeline .p-timeline-event {
            min-height: unset;
            margin-bottom: 0 !important;
        }

        ::ng-deep .security-timeline .p-timeline-event-opposite {
            display: none !important;
        }

        ::ng-deep .security-timeline .p-timeline-event-separator {
            flex: 0 0 auto;
            display: flex;
            flex-direction: column;
            align-items: center;
            margin: 0 2rem;
        }

        ::ng-deep .security-timeline .p-timeline-event-marker {
            display: flex;
            align-self: center;
            position: relative;
            z-index: 2;
        }

        ::ng-deep .security-timeline .p-timeline-event-connector {
            background: linear-gradient(180deg, #e2e8f0 0%, #cbd5e1 100%);
            width: 2px;
            flex-grow: 1;
        }

        ::ng-deep .security-timeline .p-timeline-event-content {
            flex: 1;
            padding: 0 !important;
            margin: 0 !important;
        }

        /* Event Marker */
        .event-marker {
            width: 18px;
            height: 18px;
            border-radius: 50%;
            border: 4px solid white;
            display: flex;
            align-items: center;
            justify-content: center;
            position: relative;
            transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        }

        .event-marker[data-severity="critical"] {
            background: linear-gradient(135deg, #ef4444, #dc2626);
            color: white;
            box-shadow: 0 0 0 4px rgba(239, 68, 68, 0.1), 0 4px 12px rgba(239, 68, 68, 0.25);
        }

        .event-marker[data-severity="high"] {
            background: linear-gradient(135deg, #f59e0b, #d97706);
            color: white;
            box-shadow: 0 0 0 4px rgba(245, 158, 11, 0.1), 0 4px 12px rgba(245, 158, 11, 0.25);
        }

        .event-marker[data-severity="medium"] {
            background: linear-gradient(135deg, #fbbf24, #f59e0b);
            color: white;
            box-shadow: 0 0 0 4px rgba(251, 191, 36, 0.1), 0 4px 12px rgba(251, 191, 36, 0.25);
        }

        .event-marker[data-severity="low"] {
            background: linear-gradient(135deg, #60a5fa, #3b82f6);
            color: white;
            box-shadow: 0 0 0 4px rgba(96, 165, 250, 0.1), 0 4px 12px rgba(96, 165, 250, 0.25);
        }

        .event-marker i {
            font-size: 7px;
        }

        /* Event Card */
        .event-card {
            background: white;
            border-radius: 14px;
            border: 1px solid #e2e8f0;
            margin-bottom: 3rem;
            transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
            position: relative;
            overflow: hidden;
            box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
        }

        .event-card::before {
            content: '';
            position: absolute;
            left: 0;
            top: 0;
            bottom: 0;
            width: 4px;
            opacity: 0;
            transition: opacity 0.3s;
        }

        .event-card[data-severity="critical"]::before {
            background: linear-gradient(180deg, #ef4444, #dc2626);
        }

        .event-card[data-severity="high"]::before {
            background: linear-gradient(180deg, #f59e0b, #d97706);
        }

        .event-card[data-severity="medium"]::before {
            background: linear-gradient(180deg, #fbbf24, #f59e0b);
        }

        .event-card[data-severity="low"]::before {
            background: linear-gradient(180deg, #60a5fa, #3b82f6);
        }

        .event-card:hover {
            box-shadow: 0 12px 32px rgba(0, 0, 0, 0.1);
            transform: translateX(6px) translateY(-2px);
            border-color: #cbd5e1;
        }

        .event-card:hover::before {
            opacity: 1;
        }

        .event-card:last-child {
            margin-bottom: 0;
        }

        .event-header {
            padding: 1.5rem 1.75rem;
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            gap: 1.5rem;
        }

        .event-header-content {
            display: flex;
            gap: 1rem;
            flex: 1;
        }

        .event-icon-wrapper {
            flex-shrink: 0;
        }

        .event-icon {
            width: 48px;
            height: 48px;
            border-radius: 12px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 1.375rem;
            transition: all 0.3s;
        }

        .event-card[data-severity="critical"] .event-icon {
            background: linear-gradient(135deg, #fee2e2, #fecaca);
            color: #dc2626;
            box-shadow: 0 4px 12px rgba(239, 68, 68, 0.15);
        }

        .event-card[data-severity="high"] .event-icon {
            background: linear-gradient(135deg, #fef3c7, #fde68a);
            color: #d97706;
            box-shadow: 0 4px 12px rgba(245, 158, 11, 0.15);
        }

        .event-card[data-severity="medium"] .event-icon {
            background: linear-gradient(135deg, #fef9c3, #fef08a);
            color: #ca8a04;
            box-shadow: 0 4px 12px rgba(251, 191, 36, 0.15);
        }

        .event-card[data-severity="low"] .event-icon {
            background: linear-gradient(135deg, #dbeafe, #bfdbfe);
            color: #2563eb;
            box-shadow: 0 4px 12px rgba(96, 165, 250, 0.15);
        }

        .event-card:hover .event-icon {
            transform: scale(1.08);
        }

        .event-main {
            flex: 1;
        }

        .event-title-row {
            display: flex;
            align-items: center;
            gap: 0.875rem;
            margin-bottom: 0.875rem;
        }

        .event-title {
            font-size: 1rem;
            font-weight: 600;
            color: #0f172a;
            margin: 0;
            line-height: 1.4;
        }

        ::ng-deep .event-severity-tag {
            font-size: 0.6875rem;
            padding: 0.3125rem 0.625rem;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.025em;
        }

        .event-meta {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
            gap: 0.875rem;
        }

        .meta-item {
            display: flex;
            align-items: center;
            gap: 0.625rem;
            font-size: 0.875rem;
            color: #64748b;
            padding: 0.25rem 0;
        }

        .meta-item i {
            font-size: 0.875rem;
            color: #94a3b8;
            width: 18px;
            text-align: center;
        }

        .event-actions {
            display: flex;
            gap: 0.5rem;
            flex-shrink: 0;
        }

        .action-btn {
            width: 40px;
            height: 40px;
            border-radius: 10px;
            border: 1px solid #e2e8f0;
            background: white;
            color: #64748b;
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: all 0.2s;
            font-size: 0.9375rem;
        }

        .action-btn:hover {
            background: #f8fafc;
            border-color: #cbd5e1;
            color: #475569;
            transform: translateY(-2px);
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
        }

        .action-btn.primary {
            background: linear-gradient(135deg, #ecfccb, #d9f99d);
            border-color: #d9f99d;
            color: #65a30d;
            box-shadow: 0 2px 8px rgba(132, 204, 22, 0.2);
        }

        .action-btn.primary:hover {
            background: linear-gradient(135deg, #d9f99d, #bef264);
            border-color: #bef264;
            color: #4d7c0f;
            box-shadow: 0 4px 12px rgba(132, 204, 22, 0.3);
        }

        /* Event Details */
        .event-details {
            padding: 1.25rem 1.75rem 1.5rem;
            background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
            border-top: 1px solid #e2e8f0;
        }

        .details-label {
            font-size: 0.8125rem;
            font-weight: 700;
            color: #475569;
            margin-bottom: 0.875rem;
            display: flex;
            align-items: center;
            gap: 0.625rem;
            text-transform: uppercase;
            letter-spacing: 0.05em;
        }

        .details-label::before {
            content: '';
            width: 4px;
            height: 16px;
            background: linear-gradient(180deg, #84cc16, #65a30d);
            border-radius: 2px;
        }

        .details-grid {
            display: grid;
            gap: 0.625rem;
        }

        .detail-item {
            display: flex;
            gap: 1rem;
            padding: 0.75rem 1rem;
            background: white;
            border-radius: 8px;
            font-size: 0.875rem;
            border: 1px solid #f1f5f9;
            transition: all 0.2s;
        }

        .detail-item:hover {
            background: #fafafa;
            border-color: #e2e8f0;
        }

        .detail-key {
            font-weight: 600;
            color: #475569;
            min-width: 140px;
        }

        .detail-value {
            color: #64748b;
            flex: 1;
            word-break: break-word;
        }

        .line-clamp-2 {
            display: -webkit-box;
            -webkit-line-clamp: 2;
            -webkit-box-orient: vertical;
            overflow: hidden;
        }

        .notification-item:last-child {
            border-bottom: none;
        }

        ::ng-deep .p-timeline-event-content {
            padding: 0 !important;
        }

        ::ng-deep .p-timeline-event-opposite {
            display: none !important;
        }

        /* Analytics Container */
        .analytics-container {
            padding: 1.5rem;
        }

        .analytics-header {
            background: white;
            border-radius: 16px;
            padding: 1.5rem;
            margin-bottom: 2rem;
            border: 1px solid #e2e8f0;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
            display: flex;
            justify-content: space-between;
            align-items: center;
            flex-wrap: wrap;
            gap: 1.5rem;
        }

        .time-selector {
            display: flex;
            gap: 0.5rem;
            background: #f8fafc;
            padding: 0.375rem;
            border-radius: 10px;
        }

        .time-btn {
            padding: 0.5rem 1rem;
            border-radius: 8px;
            border: none;
            background: transparent;
            color: #64748b;
            font-size: 0.875rem;
            font-weight: 500;
            cursor: pointer;
            transition: all 0.2s;
        }

        .time-btn:hover {
            background: white;
            color: #475569;
        }

        .time-btn.active {
            background: linear-gradient(135deg, #ecfccb, #d9f99d);
            color: #65a30d;
            font-weight: 600;
            box-shadow: 0 2px 4px rgba(132, 204, 22, 0.15);
        }

        /* Charts Grid */
        .charts-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(500px, 1fr));
            gap: 2rem;
            margin-bottom: 2rem;
        }

        .chart-card {
            background: white;
            border-radius: 16px;
            border: 1px solid #e2e8f0;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
            overflow: hidden;
            transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        }

        .chart-card:hover {
            box-shadow: 0 12px 32px rgba(0, 0, 0, 0.1);
            transform: translateY(-4px);
        }

        .chart-header {
            padding: 1.5rem;
            border-bottom: 1px solid #f1f5f9;
            display: flex;
            justify-content: space-between;
            align-items: center;
            background: linear-gradient(135deg, #fafafa 0%, #ffffff 100%);
        }

        .chart-title-section {
            display: flex;
            align-items: center;
            gap: 1rem;
        }

        .chart-icon {
            width: 40px;
            height: 40px;
            border-radius: 10px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 1.125rem;
        }

        .severity-icon {
            background: linear-gradient(135deg, #fee2e2, #fecaca);
            color: #dc2626;
        }

        .type-icon {
            background: linear-gradient(135deg, #dbeafe, #bfdbfe);
            color: #2563eb;
        }

        .chart-title {
            font-size: 1.0625rem;
            font-weight: 700;
            color: #0f172a;
            margin: 0;
        }

        .chart-subtitle {
            font-size: 0.8125rem;
            color: #64748b;
            margin: 0.25rem 0 0 0;
        }

        .chart-action-btn {
            width: 32px;
            height: 32px;
            border-radius: 8px;
            border: 1px solid #e2e8f0;
            background: white;
            color: #94a3b8;
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: all 0.2s;
        }

        .chart-action-btn:hover {
            background: #f8fafc;
            border-color: #cbd5e1;
            color: #64748b;
        }

        .chart-body {
            padding: 2rem 1.5rem;
            position: relative;
        }

        /* Custom Legend */
        .chart-legend-custom {
            margin-top: 2rem;
            padding-top: 2rem;
            border-top: 1px solid #f1f5f9;
            display: grid;
            gap: 1rem;
        }

        .legend-item {
            display: flex;
            align-items: center;
            gap: 0.75rem;
            padding: 0.75rem;
            border-radius: 8px;
            background: #f8fafc;
            transition: all 0.2s;
        }

        .legend-item:hover {
            background: #f1f5f9;
        }

        .legend-dot {
            width: 12px;
            height: 12px;
            border-radius: 50%;
            flex-shrink: 0;
        }

        .legend-dot.critical {
            background: linear-gradient(135deg, #ef4444, #dc2626);
            box-shadow: 0 2px 6px rgba(239, 68, 68, 0.3);
        }

        .legend-dot.high {
            background: linear-gradient(135deg, #f59e0b, #d97706);
            box-shadow: 0 2px 6px rgba(245, 158, 11, 0.3);
        }

        .legend-dot.medium {
            background: linear-gradient(135deg, #fbbf24, #f59e0b);
            box-shadow: 0 2px 6px rgba(251, 191, 36, 0.3);
        }

        .legend-dot.low {
            background: linear-gradient(135deg, #60a5fa, #3b82f6);
            box-shadow: 0 2px 6px rgba(96, 165, 250, 0.3);
        }

        .legend-label {
            flex: 1;
            font-size: 0.875rem;
            font-weight: 500;
            color: #475569;
        }

        .legend-value {
            font-size: 0.875rem;
            font-weight: 700;
            color: #0f172a;
            background: white;
            padding: 0.25rem 0.625rem;
            border-radius: 6px;
        }

        /* Quick Stats */
        /* Chart Customization */
        ::ng-deep .severity-chart canvas {
            max-height: 300px !important;
        }

        ::ng-deep .type-chart canvas {
            max-height: 300px !important;
        }

        /* Responsive */
        @media (max-width: 768px) {
            .security-dashboard {
                padding: 1.25rem;
            }

            .stats-grid {
                grid-template-columns: 1fr;
            }

            .analytics-container {
                padding: 1rem;
            }

            .analytics-header {
                flex-direction: column;
                align-items: flex-start;
            }

            .charts-grid {
                grid-template-columns: 1fr;
            }

            .time-selector {
                width: 100%;
                justify-content: space-between;
            }

            .time-btn {
                padding: 0.5rem 0.75rem;
                font-size: 0.8125rem;
            }
        }
    `],
})
export class SecurityDashboardComponent implements OnInit {
    private notificationsService = inject(NotificationsService);
    private router = inject(Router);
    private destroyRef = inject(DestroyRef);

    loading = signal(false);
    securityEvents: SecurityEvent[] = [];
    securityNotifications: Notification[] = [];
    
    // Stats
    criticalCount = 0;
    failedLoginsCount = 0;
    permissionChangesCount = 0;
    activeSessionsCount = 42; // Mock value

    // Chart data
    severityChartData: any;
    typeChartData: any;
    chartOptions: any;
    severityChartOptions: any;
    typeChartOptions: any;

    ngOnInit(): void {
        this.loadSecurityData();
        this.initializeCharts();
    }

    loadSecurityData(): void {
        this.loading.set(true);

        // Load security events
        this.notificationsService
            .getSecurityEvents()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(events => {
                this.securityEvents = events;
                this.updateStats(events);
                this.updateCharts(events);
            });

        // Load security notifications
        this.notificationsService
            .getNotificationsByCategory(NotificationCategory.SYSTEM_SECURITY)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(notifications => {
                this.securityNotifications = notifications;
                this.loading.set(false);
            });
    }

    refreshData(): void {
        this.loadSecurityData();
    }

    updateStats(events: SecurityEvent[]): void {
        this.criticalCount = events.filter(e => e.severity === 'critical').length;
        this.failedLoginsCount = events.filter(e => e.type === 'FAILED_LOGIN').length;
        this.permissionChangesCount = events.filter(e => e.type === 'PERMISSION_CHANGE').length;
    }

    initializeCharts(): void {
        // Professional Severity Chart Options
        this.severityChartOptions = {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    display: false, // Using custom legend
                },
                tooltip: {
                    backgroundColor: 'rgba(15, 23, 42, 0.95)',
                    titleColor: '#fff',
                    bodyColor: '#fff',
                    borderColor: '#e2e8f0',
                    borderWidth: 1,
                    padding: 12,
                    displayColors: false,
                    callbacks: {
                        label: function(context: any) {
                            const label = context.label || '';
                            const value = context.parsed || 0;
                            const total = context.dataset.data.reduce((a: number, b: number) => a + b, 0);
                            const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : '0.0';
                            return `${label}: ${value} (${percentage}%)`;
                        }
                    }
                },
            },
            cutout: '70%',
        };

        // Professional Type Chart Options
        this.typeChartOptions = {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    display: false,
                },
                tooltip: {
                    backgroundColor: 'rgba(15, 23, 42, 0.95)',
                    titleColor: '#fff',
                    bodyColor: '#fff',
                    borderColor: '#e2e8f0',
                    borderWidth: 1,
                    padding: 12,
                    displayColors: false,
                },
            },
            scales: {
                x: {
                    grid: {
                        display: false,
                    },
                    ticks: {
                        font: {
                            size: 11,
                            weight: '500',
                        },
                        color: '#64748b',
                    },
                },
                y: {
                    beginAtZero: true,
                    grid: {
                        color: '#f1f5f9',
                        drawBorder: false,
                    },
                    ticks: {
                        font: {
                            size: 11,
                            weight: '500',
                        },
                        color: '#64748b',
                        precision: 0,
                    },
                },
            },
        };

        // Initialize with empty data
        this.severityChartData = {
            labels: ['Critical', 'High', 'Medium', 'Low'],
            datasets: [{
                data: [0, 0, 0, 0],
                backgroundColor: [
                    'rgba(239, 68, 68, 0.9)',
                    'rgba(245, 158, 11, 0.9)',
                    'rgba(251, 191, 36, 0.9)',
                    'rgba(59, 130, 246, 0.9)',
                ],
                borderWidth: 0,
                hoverBackgroundColor: [
                    'rgba(239, 68, 68, 1)',
                    'rgba(245, 158, 11, 1)',
                    'rgba(251, 191, 36, 1)',
                    'rgba(59, 130, 246, 1)',
                ],
            }],
        };

        this.typeChartData = {
            labels: [],
            datasets: [{
                label: 'Event Count',
                data: [],
                backgroundColor: 'rgba(132, 204, 22, 0.9)',
                hoverBackgroundColor: 'rgba(132, 204, 22, 1)',
                borderWidth: 0,
                borderRadius: 8,
            }],
        };
    }

    updateCharts(events: SecurityEvent[]): void {
        // Update severity chart
        const severityCounts = {
            critical: events.filter(e => e.severity === 'critical').length,
            high: events.filter(e => e.severity === 'high').length,
            medium: events.filter(e => e.severity === 'medium').length,
            low: events.filter(e => e.severity === 'low').length,
        };

        this.severityChartData = {
            labels: ['Critical', 'High', 'Medium', 'Low'],
            datasets: [{
                data: [severityCounts.critical, severityCounts.high, severityCounts.medium, severityCounts.low],
                backgroundColor: [
                    'rgba(239, 68, 68, 0.9)',
                    'rgba(245, 158, 11, 0.9)',
                    'rgba(251, 191, 36, 0.9)',
                    'rgba(59, 130, 246, 0.9)',
                ],
                borderWidth: 0,
                hoverBackgroundColor: [
                    'rgba(239, 68, 68, 1)',
                    'rgba(245, 158, 11, 1)',
                    'rgba(251, 191, 36, 1)',
                    'rgba(59, 130, 246, 1)',
                ],
            }],
        };

        // Update type chart
        const typeCounts: Record<string, number> = {};
        events.forEach(e => {
            typeCounts[e.type] = (typeCounts[e.type] || 0) + 1;
        });

        this.typeChartData = {
            labels: Object.keys(typeCounts),
            datasets: [{
                label: 'Event Count',
                data: Object.values(typeCounts),
                backgroundColor: 'rgba(132, 204, 22, 0.9)',
                hoverBackgroundColor: 'rgba(132, 204, 22, 1)',
                borderWidth: 0,
                borderRadius: 8,
            }],
        };
    }

    viewNotification(notificationId: string): void {
        this.router.navigate(['/notifications'], { queryParams: { id: notificationId } });
    }

    viewEventDetails(event: SecurityEvent): void {
        console.log('View event details:', event);
        // In a real app, this would open a detail modal or navigate to a detail page
    }

    exportReport(): void {
        console.log('Exporting security report...');
        // In a real app, this would generate and download a report
    }

    getSeverityStyle(severity: string): 'danger' | 'warning' | 'info' | 'success' {
        const map: Record<string, 'danger' | 'warning' | 'info' | 'success'> = {
            critical: 'danger',
            high: 'warning',
            medium: 'info',
            low: 'success',
        };
        return map[severity] || 'info';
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

    getTimeAgo(date: Date): string {
        const now = new Date();
        const seconds = Math.floor((now.getTime() - new Date(date).getTime()) / 1000);

        if (seconds < 60) return 'Just now';
        if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
        if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
        if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
        return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }

    getDetailsEntries(details: Record<string, any>): [string, any][] {
        return Object.entries(details);
    }

    formatKey(key: string): string {
        return key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
    }

    // Helper methods for analytics
    getCriticalCount(): number {
        return this.securityEvents.filter(e => e.severity === 'critical').length;
    }

    getHighCount(): number {
        return this.securityEvents.filter(e => e.severity === 'high').length;
    }

    getMediumCount(): number {
        return this.securityEvents.filter(e => e.severity === 'medium').length;
    }

    getLowCount(): number {
        return this.securityEvents.filter(e => e.severity === 'low').length;
    }

    getResolvedCount(): number {
        // Mock value - in real app would check event status
        return 87;
    }

    getAffectedUsersCount(): number {
        // Get unique user count from events
        const uniqueUsers = new Set(
            this.securityEvents
                .filter(e => e.userId)
                .map(e => e.userId)
        );
        return uniqueUsers.size;
    }
}

