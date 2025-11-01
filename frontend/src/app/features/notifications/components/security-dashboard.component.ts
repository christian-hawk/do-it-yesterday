import { Component, inject, OnInit, DestroyRef, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { NotificationsService } from '@/app/core/services/notifications.service';
import { SecurityEvent } from '@/app/shared/interfaces/notification.interface';
import { NotificationHelpers } from '@/app/shared/utils';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { ChartModule } from 'primeng/chart';
import { CardModule } from 'primeng/card';
import { TabViewModule, TabView, TabPanel } from 'primeng/tabview';
import { PaginatorModule } from 'primeng/paginator';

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
        TabViewModule,
        PaginatorModule,
    ],
    template: `
        <div class="bg-white border-b border-gray-200 shadow-sm">
            <div class="max-w-7xl mx-auto px-6 py-4">
                <div class="flex items-center gap-4">
                    <div class="w-12 h-12 rounded-xl bg-purple-100 flex items-center justify-center text-purple-600 text-xl">
                        <i class="pi pi-shield"></i>
                    </div>
                    <div>
                        <h1 class="text-2xl font-bold text-gray-900">Security Dashboard</h1>
                        <p class="text-sm text-gray-500">Real-time security monitoring and threat analysis</p>
                    </div>
                </div>
            </div>
        </div>

        <div class="p-10 max-w-7xl mx-auto">
            <!-- Stats Overview -->
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
                <div class="bg-white rounded-lg p-6 shadow-qc border-1 border-neutral-150">
                    <div class="flex items-start gap-4">
                        <div class="relative">
                            <div class="w-14 h-14 rounded-lg bg-red-50 flex items-center justify-center text-red-600 text-xl">
                                <i class="pi pi-exclamation-triangle"></i>
                            </div>
                            @if (criticalCount > 0) {
                                <div class="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full animate-pulse"></div>
                            }
                        </div>
                        <div class="flex-1">
                            <div class="text-sm font-medium text-gray-600 mb-1">Critical Events</div>
                            <div class="text-3xl font-bold text-gray-900">{{ criticalCount }}</div>
                            <div class="text-xs text-gray-500 mt-1">Requires immediate attention</div>
                        </div>
                    </div>
                </div>

                <div class="bg-white rounded-lg p-6 shadow-qc border-1 border-neutral-150">
                    <div class="flex items-start gap-4">
                        <div class="w-14 h-14 rounded-lg bg-orange-50 flex items-center justify-center text-orange-600 text-xl">
                            <i class="pi pi-shield"></i>
                        </div>
                        <div class="flex-1">
                            <div class="text-sm font-medium text-gray-600 mb-1">Failed Logins</div>
                            <div class="text-3xl font-bold text-gray-900">{{ failedLoginsCount }}</div>
                            <div class="text-xs text-gray-500 mt-1">Last 24 hours</div>
                        </div>
                    </div>
                </div>

                <div class="bg-white rounded-lg p-6 shadow-qc border-1 border-neutral-150">
                    <div class="flex items-start gap-4">
                        <div class="w-14 h-14 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600 text-xl">
                            <i class="pi pi-key"></i>
                        </div>
                        <div class="flex-1">
                            <div class="text-sm font-medium text-gray-600 mb-1">Permission Changes</div>
                            <div class="text-3xl font-bold text-gray-900">{{ permissionChangesCount }}</div>
                            <div class="text-xs text-gray-500 mt-1">Monitored activities</div>
                        </div>
                    </div>
                </div>

            </div>

            <!-- Time Period Filter -->
            <div class="bg-white rounded-lg shadow-qc border-1 border-neutral-150 p-4 mb-6">
                <div class="flex items-center justify-between">
                    <div class="flex items-center gap-3">
                        <i class="pi pi-calendar text-gray-400"></i>
                        <span class="text-sm font-medium text-gray-700">Time Period:</span>
                        <div class="flex gap-2">
                            <button
                                (click)="setTimePeriod('1d')"
                                [class.bg-gray-900]="selectedPeriod === '1d'"
                                [class.text-white]="selectedPeriod === '1d'"
                                [class.border-gray-900]="selectedPeriod === '1d'"
                                [class.bg-gray-50]="selectedPeriod !== '1d'"
                                [class.text-gray-600]="selectedPeriod !== '1d'"
                                [class.border-transparent]="selectedPeriod !== '1d'"
                                class="px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 border-1 hover:bg-gray-100"
                            >
                                1 Day
                            </button>
                            <button
                                (click)="setTimePeriod('7d')"
                                [class.bg-gray-900]="selectedPeriod === '7d'"
                                [class.text-white]="selectedPeriod === '7d'"
                                [class.border-gray-900]="selectedPeriod === '7d'"
                                [class.bg-gray-50]="selectedPeriod !== '7d'"
                                [class.text-gray-600]="selectedPeriod !== '7d'"
                                [class.border-transparent]="selectedPeriod !== '7d'"
                                class="px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 border-1 hover:bg-gray-100"
                            >
                                7 Days
                            </button>
                            <button
                                (click)="setTimePeriod('30d')"
                                [class.bg-gray-900]="selectedPeriod === '30d'"
                                [class.text-white]="selectedPeriod === '30d'"
                                [class.border-gray-900]="selectedPeriod === '30d'"
                                [class.bg-gray-50]="selectedPeriod !== '30d'"
                                [class.text-gray-600]="selectedPeriod !== '30d'"
                                [class.border-transparent]="selectedPeriod !== '30d'"
                                class="px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 border-1 hover:bg-gray-100"
                            >
                                30 Days
                            </button>
                            <button
                                (click)="setTimePeriod('all')"
                                [class.bg-gray-900]="selectedPeriod === 'all'"
                                [class.text-white]="selectedPeriod === 'all'"
                                [class.border-gray-900]="selectedPeriod === 'all'"
                                [class.bg-gray-50]="selectedPeriod !== 'all'"
                                [class.text-gray-600]="selectedPeriod !== 'all'"
                                [class.border-transparent]="selectedPeriod !== 'all'"
                                class="px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 border-1 hover:bg-gray-100"
                            >
                                All Time
                            </button>
                        </div>
                    </div>
                    <div class="text-sm text-gray-600">
                        <span class="font-semibold text-gray-900">{{ totalEvents }}</span> total events
                    </div>
                </div>
            </div>

            <!-- Tabs -->
            <p-tabView>
                <!-- Security Events Stream -->
                <p-tabPanel header="Security Events" leftIcon="pi pi-bolt">
                    <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                        <div class="flex items-start gap-3 mb-6">
                            <div class="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center text-green-600">
                                <i class="pi pi-bolt"></i>
                            </div>
                            <div>
                                <h3 class="text-lg font-semibold text-gray-900">Recent Security Events</h3>
                                <p class="text-sm text-gray-500">View recent security events</p>
                            </div>
                        </div>

                        @if (securityEvents.length === 0) {
                            <div class="text-center py-16 px-4">
                                <i class="pi pi-shield text-6xl text-gray-300 mb-4 block"></i>
                                <h3 class="text-xl font-semibold text-gray-900 mb-2">All Clear</h3>
                                <p class="text-sm text-gray-500">No security events to display. System is secure.</p>
                            </div>
                        } @else {
                            <!-- Security Events List -->
                            <div class="mt-6 space-y-4">
                                @for (event of securityEvents; track event.id) {
                                    <!-- Event card -->
                                    <div class="bg-white rounded-xl p-5 border border-gray-200 shadow-sm hover:shadow-md transition-all duration-200">
                                            <!-- Card Header -->
                                            <div class="flex items-start justify-between mb-4">
                                                <div class="flex items-start gap-3 flex-1">
                                                    <!-- Severity-based icon -->
                                                    <div class="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm"
                                                         [class.bg-red-50]="event.severity === 'critical'"
                                                         [class.bg-orange-50]="event.severity === 'high'"
                                                         [class.bg-yellow-50]="event.severity === 'medium'"
                                                         [class.bg-blue-50]="event.severity === 'low'">
                                                        <i class="pi pi-shield text-lg"
                                                           [class.text-red-600]="event.severity === 'critical'"
                                                           [class.text-orange-600]="event.severity === 'high'"
                                                           [class.text-yellow-600]="event.severity === 'medium'"
                                                           [class.text-blue-600]="event.severity === 'low'"></i>
                                                    </div>
                                                    
                                                    <div class="flex-1 min-w-0">
                                                        <!-- Title and badges row -->
                                                        <div class="flex items-start justify-between gap-3 mb-3">
                                                            <div class="flex flex-col gap-1.5 flex-1">
                                                                <h4 class="text-lg font-semibold text-gray-900 leading-tight">
                                                                    {{ getEventTitle(event) }}
                                                                </h4>
                                                                <div class="flex items-center gap-2">
                                                                    <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800 border border-gray-200">
                                                                        {{ formatEventType(event.eventType) }}
                                                                    </span>
                                                                    <p-tag
                                                                        [value]="event.severity.toUpperCase()"
                                                                        [severity]="getSeverityStyle(event.severity)"
                                                                        [style]="{ 'font-weight': '600', 'font-size': '0.75rem' }"
                                                                    />
                                                                </div>
                                                            </div>
                                                        </div>
                                                        
                                                        <!-- Metadata grid -->
                                                        <div class="grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm mb-4">
                                                            @if (event.ipAddress) {
                                                                <div class="flex items-center gap-2 text-gray-700">
                                                                    <i class="pi pi-globe text-gray-400 text-xs"></i>
                                                                    <span class="font-medium text-xs text-gray-500">IP:</span>
                                                                    <span class="font-mono">{{ event.ipAddress }}</span>
                                                                </div>
                                                            }
                                                            @if (event.location) {
                                                                <div class="flex items-center gap-2 text-gray-700">
                                                                    <i class="pi pi-map-marker text-gray-400 text-xs"></i>
                                                                    <span class="font-medium text-xs text-gray-500">Location:</span>
                                                                    <span>{{ event.location }}</span>
                                                                </div>
                                                            }
                                                            @if (event.userEmail) {
                                                                <div class="flex items-center gap-2 text-gray-700">
                                                                    <i class="pi pi-user text-gray-400 text-xs"></i>
                                                                    <span class="font-medium text-xs text-gray-500">User:</span>
                                                                    <span>{{ event.userEmail }}</span>
                                                                </div>
                                                            }
                                                            <div class="flex items-center gap-2 text-gray-700">
                                                                <i class="pi pi-clock text-gray-400 text-xs"></i>
                                                                <span class="font-medium text-xs text-gray-500">Time:</span>
                                                                <span>{{ getTimeAgo(event.timestamp) }}</span>
                                                            </div>
                                                            @if (event.userAgent) {
                                                                <div class="flex items-center gap-2 text-gray-700 col-span-2">
                                                                    <i class="pi pi-desktop text-gray-400 text-xs"></i>
                                                                    <span class="font-medium text-xs text-gray-500">User Agent:</span>
                                                                    <span class="text-xs truncate">{{ event.userAgent }}</span>
                                                                </div>
                                                            }
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                            
                                            <!-- Additional Data section -->
                                            @if (event.additionalData && getDetailsEntries(event.additionalData).length > 0) {
                                                <div class="mt-4 pt-4 border-t border-gray-200">
                                                    <div class="flex items-center gap-2 mb-3">
                                                        <i class="pi pi-info-circle text-gray-400 text-sm"></i>
                                                        <span class="text-sm font-semibold text-gray-700">Additional Details</span>
                                                    </div>
                                                    <div class="grid grid-cols-2 gap-3">
                                                        @for (detail of getDetailsEntries(event.additionalData); track detail[0]) {
                                                            <div class="bg-gray-50 rounded-lg p-3 border border-gray-100">
                                                                <div class="text-xs font-medium text-gray-500 mb-1">{{ formatKey(detail[0]) }}</div>
                                                                <div class="text-sm text-gray-900 font-semibold break-all">{{ detail[1] }}</div>
                                                            </div>
                                                        }
                                                    </div>
                                                </div>
                                            }
                                    </div>
                                }
                            </div>

                            <!-- Pagination -->
                            @if (totalEvents > pageSize) {
                                <div class="mt-6">
                                    <p-paginator
                                        [rows]="pageSize"
                                        [totalRecords]="totalEvents"
                                        [first]="(currentPage - 1) * pageSize"
                                        (onPageChange)="onPageChange($event)"
                                        [rowsPerPageOptions]="[10, 20, 50]"
                                    ></p-paginator>
                                </div>
                            }
                        }
                    </div>
                </p-tabPanel>

                <!-- Event Analysis -->
                <p-tabPanel header="Event Analysis" leftIcon="pi pi-chart-line">
                    <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                        <!-- Analytics Header -->
                        <div class="flex items-start gap-3 mb-6">
                            <div class="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600">
                                <i class="pi pi-chart-bar"></i>
                            </div>
                            <div>
                                <h3 class="text-lg font-semibold text-gray-900">Security Analytics Dashboard</h3>
                                <p class="text-sm text-gray-500">Visual insights into security event patterns and trends</p>
                            </div>
                        </div>

                        <!-- Charts Grid -->
                        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            <!-- Severity Chart -->
                            <div class="bg-gray-50 rounded-lg border border-gray-200 p-6">
                                <div class="flex items-start gap-3 mb-4">
                                    <div class="w-10 h-10 rounded-lg bg-red-100 flex items-center justify-center text-red-600">
                                        <i class="pi pi-shield"></i>
                                    </div>
                                    <div>
                                        <h4 class="text-base font-semibold text-gray-900">Events by Severity</h4>
                                        <p class="text-sm text-gray-500">Security event distribution by severity level</p>
                                    </div>
                                </div>
                                <div class="space-y-4">
                                    <p-chart type="doughnut" [data]="severityChartData" [options]="severityChartOptions" />
                                    <div class="space-y-2">
                                        <div class="flex items-center justify-between px-3 py-2 rounded-lg hover:bg-white transition-colors">
                                            <div class="flex items-center gap-2">
                                                <span class="w-3 h-3 rounded-full bg-red-500"></span>
                                                <span class="text-sm text-gray-700">Critical</span>
                                            </div>
                                            <span class="text-sm font-semibold text-gray-900">{{ getCriticalCount() }}</span>
                                        </div>
                                        <div class="flex items-center justify-between px-3 py-2 rounded-lg hover:bg-white transition-colors">
                                            <div class="flex items-center gap-2">
                                                <span class="w-3 h-3 rounded-full bg-orange-500"></span>
                                                <span class="text-sm text-gray-700">High</span>
                                            </div>
                                            <span class="text-sm font-semibold text-gray-900">{{ getHighCount() }}</span>
                                        </div>
                                        <div class="flex items-center justify-between px-3 py-2 rounded-lg hover:bg-white transition-colors">
                                            <div class="flex items-center gap-2">
                                                <span class="w-3 h-3 rounded-full bg-yellow-500"></span>
                                                <span class="text-sm text-gray-700">Medium</span>
                                            </div>
                                            <span class="text-sm font-semibold text-gray-900">{{ getMediumCount() }}</span>
                                        </div>
                                        <div class="flex items-center justify-between px-3 py-2 rounded-lg hover:bg-white transition-colors">
                                            <div class="flex items-center gap-2">
                                                <span class="w-3 h-3 rounded-full bg-blue-500"></span>
                                                <span class="text-sm text-gray-700">Low</span>
                                            </div>
                                            <span class="text-sm font-semibold text-gray-900">{{ getLowCount() }}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!-- Type Chart -->
                            <div class="bg-gray-50 rounded-lg border border-gray-200 p-6">
                                <div class="flex items-start gap-3 mb-4">
                                    <div class="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center text-green-600">
                                        <i class="pi pi-list"></i>
                                    </div>
                                    <div>
                                        <h4 class="text-base font-semibold text-gray-900">Events by Type</h4>
                                        <p class="text-sm text-gray-500">Most common security event categories</p>
                                    </div>
                                </div>
                                <div>
                                    <p-chart type="bar" [data]="typeChartData" [options]="typeChartOptions" />
                                </div>
                            </div>
                        </div>
                    </div>
                </p-tabPanel>
            </p-tabView>
        </div>
    `,
})
export class SecurityDashboardComponent implements OnInit {
    private notificationsService = inject(NotificationsService);
    private router = inject(Router);
    private destroyRef = inject(DestroyRef);

    loading = signal(false);
    securityEvents: SecurityEvent[] = [];

    // Pagination
    currentPage = 1;
    pageSize = 20;
    totalEvents = 0;

    // Filter
    selectedPeriod: '1d' | '7d' | '30d' | 'all' = '7d';

    // Stats
    criticalCount = 0;
    failedLoginsCount = 0;
    permissionChangesCount = 0;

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

        // Load security events with filters and pagination
        this.notificationsService
            .getSecurityEvents({
                period: this.selectedPeriod,
                page: this.currentPage,
                limit: this.pageSize,
            })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe((response: { data: SecurityEvent[]; meta: any }) => {
                this.securityEvents = response.data;
                this.totalEvents = response.meta.total;
                this.updateStats(response.data);
                this.updateCharts(response.data);
                this.loading.set(false);
            });
    }

    refreshData(): void {
        this.loadSecurityData();
    }

    setTimePeriod(period: '1d' | '7d' | '30d' | 'all'): void {
        this.selectedPeriod = period;
        this.currentPage = 1; // Reset to first page when changing filter
        this.loadSecurityData();
    }

    onPageChange(event: any): void {
        this.currentPage = event.page + 1; // PrimeNG uses 0-based index
        this.pageSize = event.rows;
        this.loadSecurityData();
        // Scroll to top of events
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    updateStats(events: SecurityEvent[]): void {
        this.criticalCount = events.filter(e => e.severity === 'critical').length;
        this.failedLoginsCount = events.filter(e => e.eventType === 'FAILED_LOGIN').length;
        this.permissionChangesCount = events.filter(e => e.eventType === 'PERMISSION_CHANGE').length;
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
                        label: function (context: any) {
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
            typeCounts[e.eventType] = (typeCounts[e.eventType] || 0) + 1;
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
        if (this.securityEvents.length === 0) {
            console.warn('No security events to export');
            return;
        }

        try {
            // Generate CSV content
            const headers = ['Event Type', 'Severity', 'Description', 'User Email', 'IP Address', 'Location', 'Timestamp'];
            const csvRows = [headers.join(',')];

            this.securityEvents.forEach(event => {
                const row = [
                    this.formatEventType(event.eventType),
                    event.severity,
                    `"${(event.description || '').replace(/"/g, '""')}"`,
                    event.userEmail || 'N/A',
                    event.ipAddress || 'N/A',
                    event.location || 'N/A',
                    new Date(event.timestamp).toISOString()
                ];
                csvRows.push(row.join(','));
            });

            const csvContent = csvRows.join('\n');

            // Add UTF-8 BOM for better Excel compatibility
            const BOM = '\uFEFF';
            const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' });

            // Create download link
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `security-report-${new Date().toISOString().split('T')[0]}.csv`;

            // Trigger download
            document.body.appendChild(link);
            link.click();

            // Cleanup
            setTimeout(() => {
                document.body.removeChild(link);
                URL.revokeObjectURL(url);
            }, 100);

            console.log('Export completed successfully');
        } catch (error) {
            console.error('Error exporting report:', error);
        }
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
        return NotificationHelpers.getPriorityLabel(priority);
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

    getTimeAgo(date: Date): string {
        return NotificationHelpers.getTimeAgo(date);
    }

    getDetailsEntries(details: Record<string, any>): [string, any][] {
        return Object.entries(details);
    }

    formatKey(key: string): string {
        return key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
    }

    formatEventType(eventType: string): string {
        // Convert snake_case or SCREAMING_SNAKE_CASE to Title Case
        return eventType
            .toLowerCase()
            .split('_')
            .map(word => word.charAt(0).toUpperCase() + word.slice(1))
            .join(' ');
    }

    getEventTitle(event: SecurityEvent): string {
        // Priority order for title:
        // 1. Use notification title if available
        // 2. Use the formatted event type with context
        // 3. Fall back to a generic title
        
        if (event.notification?.title) {
            return event.notification.title;
        }

        // Generate a descriptive title based on event type
        const eventTypeMap: Record<string, string> = {
            'FAILED_LOGIN': 'Failed Login Attempt',
            'MULTIPLE_FAILED_LOGINS': 'Multiple Failed Login Attempts',
            'LOGIN_SUCCESS': 'Successful Login',
            'PASSWORD_CHANGED': 'Password Changed',
            'PASSWORD_RESET_REQUESTED': 'Password Reset Requested',
            'PERMISSION_CHANGE': 'Permission Change',
            'USER_ROLE_MODIFIED': 'User Role Modified',
            'ACCOUNT_LOCKOUT': 'Account Locked',
            'SUSPICIOUS_ACTIVITY_DETECTED': 'Suspicious Activity Detected',
            'NEW_DEVICE_LOGIN': 'New Device Login',
            'IP_BLOCKED': 'IP Address Blocked',
            'SYSTEM_CONFIG_CHANGE': 'System Configuration Changed',
            'DEVICE_AUTHENTICATION_ALERT': 'Device Authentication Alert',
        };

        return eventTypeMap[event.eventType] || this.formatEventType(event.eventType);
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

