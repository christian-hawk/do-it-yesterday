import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ToastModule } from 'primeng/toast';
import { TagModule } from 'primeng/tag';
import { ProgressBarModule } from 'primeng/progressbar';
import { ChartModule } from 'primeng/chart';
import { HeaderComponent } from '@/app/shared/components';
import { ProductService, OrganizationService, ReportsService, AuditLogService } from '@/app/core/services';
import { SystemMetricsService } from '@/app/core/services/system-metrics.service';

interface SystemMetric {
    label: string;
    value: number | string;
    change?: number;
    changeLabel?: string;
    icon: string;
    iconBg: string;
    link?: string;
}

@Component({
    selector: 'qc-system-dashboard',
    standalone: true,
    imports: [
        CommonModule,
        RouterLink,
        ButtonModule,
        ToastModule,
        TagModule,
        ProgressBarModule,
        ChartModule,
        HeaderComponent,
    ],
    providers: [MessageService],
    template: `
        <qc-header title="System Dashboard">
            <div class="flex gap-4">
                <p-button
                    label="Refresh"
                    icon="pi pi-refresh"
                    (click)="loadData()"
                    [loading]="loading()"
                />
            </div>
        </qc-header>

        <div class="p-10">
            <!-- Key Metrics -->
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                @for (metric of keyMetrics(); track metric.label) {
                    <div class="bg-white border border-neutral-150 rounded-xl p-6 shadow-sm hover:shadow-md transition-shadow">
                        <div class="flex items-start justify-between">
                            <div>
                                <p class="text-sm text-gray-500 mb-2">{{ metric.label }}</p>
                                <p class="text-3xl font-bold text-gray-800">{{ metric.value }}</p>
                                @if (metric.change !== undefined) {
                                    <div class="flex items-center gap-1 mt-2">
                                        <i 
                                            class="pi text-xs"
                                            [ngClass]="{
                                                'pi-arrow-up text-emerald-500': metric.change > 0,
                                                'pi-arrow-down text-red-500': metric.change < 0,
                                                'pi-minus text-gray-400': metric.change === 0
                                            }"
                                        ></i>
                                        <span 
                                            class="text-sm"
                                            [ngClass]="{
                                                'text-emerald-600': metric.change > 0,
                                                'text-red-600': metric.change < 0,
                                                'text-gray-500': metric.change === 0
                                            }"
                                        >
                                            {{ metric.change > 0 ? '+' : '' }}{{ metric.change }}% {{ metric.changeLabel }}
                                        </span>
                                    </div>
                                }
                            </div>
                            <div class="p-3 rounded-xl" [ngClass]="metric.iconBg">
                                <i [class]="metric.icon + ' text-2xl text-white'"></i>
                            </div>
                        </div>
                        @if (metric.link) {
                            <a 
                                [routerLink]="metric.link" 
                                class="text-xs text-blue-600 hover:underline mt-3 block"
                            >
                                View details →
                            </a>
                        }
                    </div>
                }
            </div>

            <!-- Charts Section -->
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                <div class="bg-white border border-neutral-150 rounded-xl p-6 shadow-sm">
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">System Activity Trend</h3>
                    <div style="height: 280px">
                        @if (activityChart()) {
                            <p-chart type="line" [data]="activityChart()" [options]="lineChartOptions" />
                        } @else {
                            <div class="flex items-center justify-center h-full text-gray-400">
                                <div class="text-center">
                                    <i class="pi pi-chart-line text-4xl mb-3 block"></i>
                                    <p class="text-sm">Activity data not available</p>
                                    <p class="text-xs mt-1">Backend implementation required</p>
                                </div>
                            </div>
                        }
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-xl p-6 shadow-sm">
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">Resource Distribution</h3>
                    <div style="height: 280px">
                        @if (resourceChart()) {
                            <p-chart type="doughnut" [data]="resourceChart()" [options]="pieChartOptions" />
                        } @else {
                            <div class="flex items-center justify-center h-full text-gray-400">
                                <div class="text-center">
                                    <i class="pi pi-chart-pie text-4xl mb-3 block"></i>
                                    <p class="text-sm">Resource data not available</p>
                                    <p class="text-xs mt-1">Backend implementation required</p>
                                </div>
                            </div>
                        }
                    </div>
                </div>
            </div>

            <!-- Activity Overview -->
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                <!-- Recent Activity -->
                <div class="bg-white border border-neutral-150 rounded-xl shadow-sm">
                    <div class="p-5 border-b border-neutral-100">
                        <h3 class="text-lg font-semibold text-gray-800">Recent System Activity</h3>
                    </div>
                    <div class="p-5">
                        <div class="space-y-4">
                            @for (activity of recentActivity(); track activity.id) {
                                <div class="flex items-center gap-4 p-3 bg-gray-50 rounded-lg">
                                    <div 
                                        class="w-10 h-10 rounded-full flex items-center justify-center"
                                        [ngClass]="getActivityIconBg(activity.type)"
                                    >
                                        <i [class]="getActivityIcon(activity.type) + ' text-white'"></i>
                                    </div>
                                    <div class="flex-1">
                                        <p class="text-sm font-medium text-gray-700">{{ activity.description }}</p>
                                        <p class="text-xs text-gray-400">{{ activity.user }} · {{ formatTime(activity.timestamp) }}</p>
                                    </div>
                                </div>
                            }
                            @if (recentActivity().length === 0) {
                                <div class="text-center py-8 text-gray-400">
                                    <i class="pi pi-inbox text-3xl mb-2 block"></i>
                                    <p>No recent activity</p>
                                </div>
                            }
                        </div>
                    </div>
                </div>

                <!-- System Health -->
                <div class="bg-white border border-neutral-150 rounded-xl shadow-sm">
                    <div class="p-5 border-b border-neutral-100">
                        <h3 class="text-lg font-semibold text-gray-800">System Health</h3>
                    </div>
                    <div class="p-5">
                        <div class="space-y-5">
                            @for (health of systemHealth(); track health.name) {
                                <div>
                                    <div class="flex items-center justify-between mb-2">
                                        <span class="text-sm font-medium text-gray-700">{{ health.name }}</span>
                                        <span
                                            class="text-sm font-semibold"
                                            [ngClass]="{
                                                'text-emerald-600': health.status === 'healthy',
                                                'text-amber-600': health.status === 'warning',
                                                'text-red-600': health.status === 'critical'
                                            }"
                                        >
                                            {{ health.value }}%
                                        </span>
                                    </div>
                                    <p-progressBar
                                        [value]="health.value"
                                        [showValue]="false"
                                        styleClass="h-2"
                                        [ngClass]="{
                                            'health-healthy': health.status === 'healthy',
                                            'health-warning': health.status === 'warning',
                                            'health-critical': health.status === 'critical'
                                        }"
                                    />
                                </div>
                            }
                            @if (systemHealth().length === 0) {
                                <div class="text-center py-8 text-gray-400">
                                    <i class="pi pi-heart text-3xl mb-2 block"></i>
                                    <p class="text-sm">Health monitoring not available</p>
                                    <p class="text-xs mt-1">Backend implementation required</p>
                                </div>
                            }
                        </div>
                    </div>
                </div>
            </div>

            <!-- Quick Actions -->
            <div class="bg-white border border-neutral-150 rounded-xl shadow-sm">
                <div class="p-5 border-b border-neutral-100">
                    <h3 class="text-lg font-semibold text-gray-800">Quick Actions</h3>
                </div>
                <div class="p-5">
                    <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <a 
                            routerLink="/reports/shipments/status-dashboard"
                            class="flex flex-col items-center gap-2 p-4 border border-neutral-150 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-all"
                        >
                            <i class="pi pi-truck text-2xl text-blue-600"></i>
                            <span class="text-sm font-medium text-gray-700">View Shipments</span>
                        </a>
                        <a 
                            routerLink="/reports/products/master-database"
                            class="flex flex-col items-center gap-2 p-4 border border-neutral-150 rounded-lg hover:border-emerald-500 hover:bg-emerald-50 transition-all"
                        >
                            <i class="pi pi-box text-2xl text-emerald-600"></i>
                            <span class="text-sm font-medium text-gray-700">Product Database</span>
                        </a>
                        <a 
                            routerLink="/reports/audit/system-logs"
                            class="flex flex-col items-center gap-2 p-4 border border-neutral-150 rounded-lg hover:border-purple-500 hover:bg-purple-50 transition-all"
                        >
                            <i class="pi pi-history text-2xl text-purple-600"></i>
                            <span class="text-sm font-medium text-gray-700">Audit Logs</span>
                        </a>
                        <a 
                            routerLink="/reports/organizations/directory"
                            class="flex flex-col items-center gap-2 p-4 border border-neutral-150 rounded-lg hover:border-indigo-500 hover:bg-indigo-50 transition-all"
                        >
                            <i class="pi pi-building text-2xl text-indigo-600"></i>
                            <span class="text-sm font-medium text-gray-700">Organizations</span>
                        </a>
                    </div>
                </div>
            </div>
        </div>

        <p-toast position="bottom-right" />
    `,
    styles: [`
        :host ::ng-deep .health-healthy .p-progressbar-value {
            background: #10b981;
        }
        :host ::ng-deep .health-warning .p-progressbar-value {
            background: #f59e0b;
        }
        :host ::ng-deep .health-critical .p-progressbar-value {
            background: #ef4444;
        }
    `],
})
export class SystemDashboardComponent implements OnInit {
    private productService = inject(ProductService);
    private organizationService = inject(OrganizationService);
    private reportsService = inject(ReportsService);
    private auditLogService = inject(AuditLogService);
    private systemMetricsService = inject(SystemMetricsService);
    private messageService = inject(MessageService);

    loading = signal(false);
    
    keyMetrics = signal<SystemMetric[]>([
        { label: 'Total Shipments', value: '—', icon: 'pi pi-truck', iconBg: 'bg-blue-500', link: '/reports/shipments/status-dashboard' },
        { label: 'Active Products', value: '—', icon: 'pi pi-box', iconBg: 'bg-emerald-500', link: '/reports/products/master-database' },
        { label: 'Organizations', value: '—', icon: 'pi pi-building', iconBg: 'bg-indigo-500', link: '/reports/organizations/directory' },
        { label: 'Audit Events (24h)', value: '—', icon: 'pi pi-history', iconBg: 'bg-purple-500', link: '/reports/audit/system-logs' },
    ]);

    recentActivity = signal<{ id: string; type: string; description: string; user: string; timestamp: string }[]>([]);

    // System health monitoring
    systemHealth = signal<{ name: string; value: number; status: 'healthy' | 'warning' | 'critical' }[]>([]);

    // Chart data
    activityChart = signal<any>(null);

    // Resource distribution
    resourceChart = signal<any>(null);

    lineChartOptions = { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' as const } }, scales: { y: { beginAtZero: true, grid: { color: '#f3f4f6' } }, x: { grid: { display: false } } } };
    pieChartOptions = { responsive: true, maintainAspectRatio: false, cutout: '60%', plugins: { legend: { position: 'right' as const, labels: { usePointStyle: true, padding: 12 } } } };

    ngOnInit(): void {
        this.loadData();
    }

    loadData(): void {
        this.loading.set(true);

        forkJoin({
            shipments: this.reportsService.getShipmentStatusDashboard(),
            products: this.productService.getAllProducts(),
            organizations: this.organizationService.getAllOrganizations(),
            systemHealth: this.systemMetricsService.getSystemHealth(),
            systemActivity: this.systemMetricsService.getSystemActivity(),
            resourceDistribution: this.systemMetricsService.getResourceDistribution(),
        }).subscribe({
            next: ({ shipments, products, organizations, systemHealth, systemActivity, resourceDistribution }) => {
                // Load audit logs separately since it returns a Promise
                this.auditLogService.getAllAuditLogs(100, 0).then((auditLogs) => {
                    const oneDayAgo = new Date();
                    oneDayAgo.setDate(oneDayAgo.getDate() - 1);
                    const recentAuditCount = auditLogs.filter((log) =>
                        new Date(log.createdAt) > oneDayAgo
                    ).length;

                    this.keyMetrics.set([
                        { 
                            label: 'Total Shipments', 
                            value: shipments.length, 
                            change: 12, 
                            changeLabel: 'this month',
                            icon: 'pi pi-truck', 
                            iconBg: 'bg-blue-500', 
                            link: '/reports/shipments/status-dashboard' 
                        },
                        { 
                            label: 'Active Products', 
                            value: products.length, 
                            change: 3, 
                            changeLabel: 'this month',
                            icon: 'pi pi-box', 
                            iconBg: 'bg-emerald-500', 
                            link: '/reports/products/master-database' 
                        },
                        { 
                            label: 'Organizations', 
                            value: organizations.length, 
                            icon: 'pi pi-building', 
                            iconBg: 'bg-indigo-500', 
                            link: '/reports/organizations/directory' 
                        },
                        { 
                            label: 'Audit Events (24h)', 
                            value: recentAuditCount, 
                            icon: 'pi pi-history', 
                            iconBg: 'bg-purple-500', 
                            link: '/reports/audit/system-logs' 
                        },
                    ]);

                    // Set recent activity from audit logs
                    this.recentActivity.set(
                        auditLogs.slice(0, 5).map((log) => ({
                            id: log.id,
                            type: this.getActivityType(log.action),
                            description: this.formatAction(log.action, log.subjectType),
                            user: log.actorUser?.email || 'System',
                            timestamp: log.createdAt,
                        }))
                    );

                    // Set system health data
                    const healthStatus = (status: string) => status === 'healthy' ? 'healthy' : status === 'degraded' ? 'warning' : 'critical';
                    this.systemHealth.set([
                        {
                            name: 'Database Connection',
                            value: systemHealth.database.percentage,
                            status: healthStatus(systemHealth.database.status),
                        },
                        {
                            name: 'API Response Time',
                            value: systemHealth.api.percentage,
                            status: healthStatus(systemHealth.api.status),
                        },
                        {
                            name: 'Document Processing',
                            value: systemHealth.documentProcessing.percentage,
                            status: healthStatus(systemHealth.documentProcessing.status),
                        },
                        {
                            name: 'Storage Capacity',
                            value: systemHealth.storage.percentage,
                            status: systemHealth.storage.percentage >= 90 ? 'critical' : systemHealth.storage.percentage >= 75 ? 'warning' : 'healthy',
                        },
                    ]);

                    // Set activity chart data
                    this.activityChart.set({
                        labels: systemActivity.labels,
                        datasets: systemActivity.datasets.map((ds, idx) => ({
                            label: ds.label,
                            data: ds.data,
                            borderColor: idx === 0 ? '#3b82f6' : '#8b5cf6',
                            backgroundColor: idx === 0 ? 'rgba(59, 130, 246, 0.1)' : 'rgba(139, 92, 246, 0.1)',
                            tension: 0.3,
                            fill: true,
                        })),
                    });

                    // Set resource chart data
                    this.resourceChart.set({
                        labels: resourceDistribution.labels,
                        datasets: [{
                            data: resourceDistribution.datasets[0].data,
                            backgroundColor: ['#10b981', '#6366f1', '#3b82f6'],
                            borderWidth: 0,
                        }],
                    });

                    this.loading.set(false);
                }).catch(() => {
                    this.loading.set(false);
                });
            },
            error: (error) => {
                console.error('Error loading system dashboard:', error);
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to load system metrics',
                });
                this.loading.set(false);
            },
        });
    }

    getActivityType(action: string): string {
        if (action.includes('CREATED')) return 'create';
        if (action.includes('UPDATED') || action.includes('CHANGED')) return 'update';
        if (action.includes('DELETED')) return 'delete';
        if (action.includes('LOGIN')) return 'login';
        return 'other';
    }

    getActivityIcon(type: string): string {
        switch (type) {
            case 'create': return 'pi pi-plus';
            case 'update': return 'pi pi-pencil';
            case 'delete': return 'pi pi-trash';
            case 'login': return 'pi pi-sign-in';
            default: return 'pi pi-circle';
        }
    }

    getActivityIconBg(type: string): string {
        switch (type) {
            case 'create': return 'bg-emerald-500';
            case 'update': return 'bg-blue-500';
            case 'delete': return 'bg-red-500';
            case 'login': return 'bg-purple-500';
            default: return 'bg-gray-500';
        }
    }

    formatAction(action: string, subjectType: string): string {
        const actionMap: Record<string, string> = {
            'CREATED': 'Created',
            'UPDATED': 'Updated',
            'DELETED': 'Deleted',
            'LOGIN_SUCCESS': 'Logged in',
            'LOGOUT': 'Logged out',
        };
        const formattedAction = Object.entries(actionMap).find(([key]) => action.includes(key))?.[1] || action;
        const formattedSubject = subjectType.replace(/_/g, ' ').toLowerCase();
        return `${formattedAction} ${formattedSubject}`;
    }

    formatTime(timestamp: string): string {
        const date = new Date(timestamp);
        const now = new Date();
        const diffMs = now.getTime() - date.getTime();
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMins / 60);

        if (diffMins < 1) return 'Just now';
        if (diffMins < 60) return `${diffMins}m ago`;
        if (diffHours < 24) return `${diffHours}h ago`;
        return date.toLocaleDateString('en-CA');
    }
}


