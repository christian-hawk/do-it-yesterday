import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ToastModule } from 'primeng/toast';
import { TagModule } from 'primeng/tag';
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

<!-- API Endpoints Health -->
                <div class="bg-white border border-neutral-150 rounded-xl shadow-sm">
                    <div class="p-5 border-b border-neutral-100">
                        <h3 class="text-lg font-semibold text-gray-800">API Endpoints Health</h3>
                    </div>
                    <div class="p-5">
                        <div class="grid grid-cols-1 gap-3">
                            @for (health of systemHealth(); track health.name) {
                                <div class="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-100">
                                    <div class="flex items-center gap-3">
                                        <div
                                            class="w-6 h-6 rounded-full flex items-center justify-center"
                                            [ngClass]="{
                                                'bg-emerald-100': health.status === 'healthy',
                                                'bg-amber-100': health.status === 'warning',
                                                'bg-red-100': health.status === 'critical'
                                            }"
                                        >
                                            @if (health.status === 'healthy') {
                                                <i class="pi pi-check text-sm text-emerald-600"></i>
                                            } @else if (health.status === 'warning') {
                                                <i class="pi pi-exclamation-triangle text-sm text-amber-600"></i>
                                            } @else {
                                                <i class="pi pi-times text-sm text-red-600"></i>
                                            }
                                        </div>
                                        <span class="text-sm font-medium text-gray-700">{{ health.name }}</span>
                                    </div>
                                    <div class="flex items-center gap-3">
                                        <span
                                            class="text-xs font-mono px-2 py-1 rounded"
                                            [ngClass]="{
                                                'bg-emerald-50 text-emerald-700': health.status === 'healthy',
                                                'bg-amber-50 text-amber-700': health.status === 'warning',
                                                'bg-red-50 text-red-700': health.status === 'critical'
                                            }"
                                        >
                                            {{ health.responseTime }}ms
                                        </span>
                                        <span
                                            class="text-xs font-medium capitalize"
                                            [ngClass]="{
                                                'text-emerald-600': health.status === 'healthy',
                                                'text-amber-600': health.status === 'warning',
                                                'text-red-600': health.status === 'critical'
                                            }"
                                        >
                                            {{ health.status }}
                                        </span>
                                    </div>
                                </div>
                            }
                            @if (systemHealth().length === 0) {
                                <div class="text-center py-8 text-gray-400">
                                    <i class="pi pi-server text-3xl mb-2 block"></i>
                                    <p class="text-sm">API health monitoring not available</p>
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
    systemHealth = signal<{ name: string; status: 'healthy' | 'warning' | 'critical'; responseTime: number }[]>([]);

    ngOnInit(): void {
        this.loadData();
    }

    loadData(): void {
        this.loading.set(true);

        forkJoin({
            shipments: this.reportsService.getShipmentStatusDashboard(),
            products: this.productService.getAllProducts(),
            organizations: this.organizationService.getAllOrganizations(),
            systemHealth: this.systemMetricsService.getSystemHealth().pipe(
                catchError((error) => {
                    console.error('Failed to load system health:', error);
                    return of(null);
                })
            ),
        }).subscribe({
            next: ({ shipments, products, organizations, systemHealth }) => {
                // Extract data from wrapper if present
                const healthData = (systemHealth as any)?.data || systemHealth;

                // Set API health data from backend if available
                if (healthData && healthData.database) {
                    const mapStatus = (status: 'healthy' | 'degraded' | 'critical'): 'healthy' | 'warning' | 'critical' => {
                        return status === 'degraded' ? 'warning' : status;
                    };

                    this.systemHealth.set([
                        {
                            name: 'Database',
                            status: mapStatus(healthData.database.status),
                            responseTime: healthData.database.responseTimeMs,
                        },
                        {
                            name: 'Shipments API',
                            status: mapStatus(healthData.shipmentsApi.status),
                            responseTime: healthData.shipmentsApi.responseTimeMs,
                        },
                        {
                            name: 'Products API',
                            status: mapStatus(healthData.productsApi.status),
                            responseTime: healthData.productsApi.responseTimeMs,
                        },
                        {
                            name: 'Organizations API',
                            status: mapStatus(healthData.organizationsApi.status),
                            responseTime: healthData.organizationsApi.responseTimeMs,
                        },
                        {
                            name: 'Reports API',
                            status: mapStatus(healthData.reportsApi.status),
                            responseTime: healthData.reportsApi.responseTimeMs,
                        },
                        {
                            name: 'Audit Logs API',
                            status: mapStatus(healthData.auditLogsApi.status),
                            responseTime: healthData.auditLogsApi.responseTimeMs,
                        },
                        {
                            name: 'Documents API',
                            status: mapStatus(healthData.documentsApi.status),
                            responseTime: healthData.documentsApi.responseTimeMs,
                        },
                    ]);
                } else {
                    console.error('System health data is undefined or malformed:', systemHealth);
                }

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

                    this.loading.set(false);
                }).catch((error) => {
                    console.error('Error loading audit logs:', error);
                    // Still set loading to false and show what we have
                    this.loading.set(false);
                });
            },
            error: (error) => {
                console.error('Error loading system dashboard:', error);
                console.error('Error details:', JSON.stringify(error, null, 2));
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: `Failed to load system metrics: ${error?.error?.message || error?.message || 'Unknown error'}`,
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


