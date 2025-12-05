import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { DropdownModule } from 'primeng/dropdown';
import { ToastModule } from 'primeng/toast';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { ChartModule } from 'primeng/chart';
import { HeaderComponent } from '@/app/shared/components';
import { AuditLogService, AuditLog } from '@/app/core/services';

interface UserActivitySummary {
    userId: string;
    email: string;
    role: string;
    totalActions: number;
    successCount: number;
    failureCount: number;
    lastActivity: string;
    actionsByType: Record<string, number>;
}

@Component({
    selector: 'qc-user-activity-report',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        ButtonModule,
        TableModule,
        InputTextModule,
        DropdownModule,
        ToastModule,
        TagModule,
        TooltipModule,
        ChartModule,
        HeaderComponent,
    ],
    providers: [MessageService],
    template: `
        <qc-header title="User Activity Report">
            <div class="flex gap-4">
                <p-button
                    label="Export CSV"
                    icon="pi pi-download"
                    severity="secondary"
                    variant="outlined"
                    (click)="exportToCsv()"
                    [disabled]="loading() || userSummaries().length === 0"
                />
                <p-button
                    label="Refresh"
                    icon="pi pi-refresh"
                    (click)="loadData()"
                    [loading]="loading()"
                />
            </div>
        </qc-header>

        <div class="p-10">
            <!-- Summary Cards -->
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Active Users</p>
                            <p class="text-2xl font-bold text-gray-800">{{ totalUsers() }}</p>
                        </div>
                        <div class="p-3 bg-blue-50 rounded-lg">
                            <i class="pi pi-users text-blue-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Total Actions</p>
                            <p class="text-2xl font-bold text-purple-600">{{ totalActions() }}</p>
                        </div>
                        <div class="p-3 bg-purple-50 rounded-lg">
                            <i class="pi pi-history text-purple-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Avg Actions/User</p>
                            <p class="text-2xl font-bold text-emerald-600">{{ avgActionsPerUser() }}</p>
                        </div>
                        <div class="p-3 bg-emerald-50 rounded-lg">
                            <i class="pi pi-chart-bar text-emerald-600 text-xl"></i>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Charts Section -->
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">Top Users by Activity</h3>
                    <div style="height: 280px">
                        <p-chart type="bar" [data]="topUsersChart()" [options]="barChartOptions" />
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">Success vs Failure Rate</h3>
                    <div style="height: 280px">
                        <p-chart type="doughnut" [data]="outcomeChart()" [options]="pieChartOptions" />
                    </div>
                </div>
            </div>

            <!-- Main Table -->
            <div class="border border-neutral-150 rounded-lg overflow-hidden shadow-qc bg-white">
                <div class="p-6">
                    <!-- Filters -->
                    <form [formGroup]="filterForm" class="mb-6">
                        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Search User</label>
                                <input
                                    type="text"
                                    pInputText
                                    placeholder="Search by email..."
                                    class="w-full"
                                    formControlName="searchTerm"
                                />
                            </div>
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Role</label>
                                <p-dropdown
                                    [options]="roleOptions()"
                                    formControlName="role"
                                    placeholder="All roles"
                                    [showClear]="true"
                                    styleClass="w-full"
                                />
                            </div>
                            <div class="flex items-end">
                                <p-button
                                    label="Clear"
                                    severity="secondary"
                                    variant="text"
                                    size="small"
                                    (click)="clearFilters()"
                                />
                            </div>
                        </div>
                    </form>

                    <!-- Data Table -->
                    <p-table
                        [value]="filteredSummaries()"
                        [paginator]="true"
                        [rows]="10"
                        [rowsPerPageOptions]="[10, 25, 50]"
                        [showCurrentPageReport]="true"
                        currentPageReportTemplate="Showing {first} to {last} of {totalRecords} users"
                        styleClass="p-datatable-sm"
                        responsiveLayout="scroll"
                        [loading]="loading()"
                        [sortField]="'totalActions'"
                        [sortOrder]="-1"
                    >
                        <ng-template pTemplate="header">
                            <tr>
                                <th pSortableColumn="email">User <p-sortIcon field="email" /></th>
                                <th pSortableColumn="role" style="width: 150px">Role <p-sortIcon field="role" /></th>
                                <th pSortableColumn="totalActions" style="width: 120px">
                                    Total Actions <p-sortIcon field="totalActions" />
                                </th>
                                <th style="width: 100px">Success</th>
                                <th style="width: 100px">Failed</th>
                                <th pSortableColumn="lastActivity" style="width: 160px">
                                    Last Activity <p-sortIcon field="lastActivity" />
                                </th>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="body" let-user>
                            <tr>
                                <td>
                                    <span class="font-medium">{{ user.email }}</span>
                                </td>
                                <td>
                                    <p-tag
                                        [value]="user.role"
                                        [severity]="getRoleSeverity(user.role)"
                                        styleClass="text-xs"
                                    />
                                </td>
                                <td>
                                    <span class="font-bold">{{ user.totalActions }}</span>
                                </td>
                                <td>
                                    <span class="text-emerald-600 font-medium">{{ user.successCount }}</span>
                                </td>
                                <td>
                                    <span class="text-red-600 font-medium" [ngClass]="{ 'text-gray-300': user.failureCount === 0 }">
                                        {{ user.failureCount }}
                                    </span>
                                </td>
                                <td>
                                    <span class="text-sm text-gray-500">
                                        {{ formatDateTime(user.lastActivity) }}
                                    </span>
                                </td>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="emptymessage">
                            <tr>
                                <td colspan="6" class="text-center py-12">
                                    <div class="text-gray-500">
                                        <i class="pi pi-users text-4xl mb-3 block"></i>
                                        <p class="text-lg font-medium">No user activity found</p>
                                    </div>
                                </td>
                            </tr>
                        </ng-template>
                    </p-table>
                </div>
            </div>
        </div>

        <p-toast position="bottom-right" />
    `,
})
export class UserActivityReportComponent implements OnInit {
    private auditLogService = inject(AuditLogService);
    private messageService = inject(MessageService);
    private fb = inject(FormBuilder);

    logs = signal<AuditLog[]>([]);
    userSummaries = signal<UserActivitySummary[]>([]);
    filteredSummaries = signal<UserActivitySummary[]>([]);
    loading = signal(false);
    filterForm: FormGroup;

    totalUsers = computed(() => this.filteredSummaries().length);
    totalActions = computed(() => this.filteredSummaries().reduce((sum, u) => sum + u.totalActions, 0));
    avgActionsPerUser = computed(() => {
        const users = this.filteredSummaries().length;
        if (users === 0) return 0;
        return Math.round(this.totalActions() / users);
    });

    // Chart data
    topUsersChart = computed(() => {
        const users = this.filteredSummaries().slice().sort((a, b) => b.totalActions - a.totalActions).slice(0, 8);
        return {
            labels: users.map(u => u.email.split('@')[0]),
            datasets: [{ label: 'Actions', data: users.map(u => u.totalActions), backgroundColor: '#3b82f6', borderRadius: 6 }]
        };
    });

    outcomeChart = computed(() => {
        const users = this.filteredSummaries();
        const success = users.reduce((sum, u) => sum + u.successCount, 0);
        const failure = users.reduce((sum, u) => sum + u.failureCount, 0);
        return {
            labels: ['Successful', 'Failed'],
            datasets: [{ data: [success, failure], backgroundColor: ['#22c55e', '#ef4444'], borderWidth: 0 }]
        };
    });

    barChartOptions = { responsive: true, maintainAspectRatio: false, indexAxis: 'y' as const, plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, grid: { color: '#f3f4f6' } }, y: { grid: { display: false } } } };
    pieChartOptions = { responsive: true, maintainAspectRatio: false, cutout: '60%', plugins: { legend: { position: 'right' as const, labels: { usePointStyle: true, padding: 16 } } } };

    roleOptions = computed(() => {
        const roles = new Set<string>();
        this.userSummaries().forEach((u) => roles.add(u.role));
        return Array.from(roles).map((r) => ({ label: r, value: r }));
    });

    constructor() {
        this.filterForm = this.fb.group({
            searchTerm: [''],
            role: [null],
        });

        this.filterForm.valueChanges.subscribe(() => {
            this.applyFilters();
        });
    }

    ngOnInit(): void {
        this.loadData();
    }

    loadData(): void {
        this.loading.set(true);
        this.auditLogService.getAllAuditLogs(500, 0).then(
            (data) => {
                // If no data, use sample data for demonstration
                if (data.length === 0) {
                    this.logs.set(this.getSampleData());
                    this.messageService.add({
                        severity: 'info',
                        summary: 'Sample Data',
                        detail: 'Showing sample user activity for demonstration',
                        life: 3000,
                    });
                } else {
                    this.logs.set(data);
                }
                this.buildUserSummaries();
                this.applyFilters();
                this.loading.set(false);
            },
        ).catch((error: unknown) => {
            console.error('Error loading audit logs:', error);
            // Load sample data on error
            this.logs.set(this.getSampleData());
            this.buildUserSummaries();
            this.applyFilters();
            this.loading.set(false);
            this.messageService.add({
                severity: 'info',
                summary: 'Sample Data',
                detail: 'Showing sample user activity for demonstration',
                life: 3000,
            });
        });
    }

    private getSampleData(): AuditLog[] {
        const now = new Date();
        const sampleUsers = [
            { id: 'user-1', email: 'jason.cisarello@teammateai.com', role: 'System Administrator' },
            { id: 'user-2', email: 'natnael@sonofacoder.com', role: 'Quality Control Officer' },
            { id: 'user-3', email: 'samir@sonofacoder.com', role: 'Disposition Consultant' },
            { id: 'user-4', email: 'hamza@sonofacoder.com', role: 'Auditor' },
        ];
        const sampleActions = [
            'LOGIN_FAILED', 'ACCOUNT_ACTIVATED', 'ADMIN_ROLE_ASSIGNED', 
            'SYSTEM_CONFIG_CHANGED', 'ACCOUNT_CREATED',
        ];

        return Array.from({ length: 50 }, (_, i) => {
            const user = sampleUsers[i % sampleUsers.length];
            const action = sampleActions[i % sampleActions.length];
            const hoursAgo = i * 2;
            const createdAt = new Date(now.getTime() - hoursAgo * 3600000);
            
            return {
                id: `sample-${i}`,
                createdAt: createdAt.toISOString(),
                actorUserId: user.id,
                actorType: 'USER' as const,
                subjectType: 'user',
                subjectId: crypto.randomUUID(),
                action: action,
                outcome: action.includes('FAILED') ? 'FAILURE' as const : 'SUCCESS' as const,
                ipAddress: '195.166.217.183',
                userAgentId: null,
                requestId: null,
                correlationId: null,
                details: null,
                actorUser: { email: user.email, role: user.role } as any,
                userAgent: undefined,
            } as AuditLog;
        });
    }

    buildUserSummaries(): void {
        const userMap = new Map<string, UserActivitySummary>();

        this.logs().forEach((log) => {
            const email = log.actorUser?.email || 'System';
            const userId = log.actorUserId || 'system';

            if (!userMap.has(userId)) {
                userMap.set(userId, {
                    userId,
                    email,
                    role: log.actorUser?.role || log.actorType,
                    totalActions: 0,
                    successCount: 0,
                    failureCount: 0,
                    lastActivity: log.createdAt,
                    actionsByType: {},
                });
            }

            const summary = userMap.get(userId)!;
            summary.totalActions++;
            if (log.outcome === 'SUCCESS') {
                summary.successCount++;
            } else {
                summary.failureCount++;
            }

            if (new Date(log.createdAt) > new Date(summary.lastActivity)) {
                summary.lastActivity = log.createdAt;
            }

            summary.actionsByType[log.action] = (summary.actionsByType[log.action] || 0) + 1;
        });

        this.userSummaries.set(Array.from(userMap.values()));
    }

    applyFilters(): void {
        const { searchTerm, role } = this.filterForm.value;
        let filtered = [...this.userSummaries()];

        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            filtered = filtered.filter((u) => u.email.toLowerCase().includes(term));
        }

        if (role) {
            filtered = filtered.filter((u) => u.role === role);
        }

        this.filteredSummaries.set(filtered);
    }

    clearFilters(): void {
        this.filterForm.reset();
    }

    getRoleSeverity(role: string): 'success' | 'info' | 'warning' | 'danger' | 'secondary' {
        if (role.includes('Admin')) return 'danger';
        if (role.includes('Quality')) return 'warning';
        if (role.includes('Auditor')) return 'info';
        return 'secondary';
    }

    formatDateTime(date: string): string {
        if (!date) return '—';
        return new Date(date).toLocaleString('en-CA', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
        });
    }

    exportToCsv(): void {
        const summaries = this.filteredSummaries();
        const headers = ['Email', 'Role', 'Total Actions', 'Successful', 'Failed', 'Last Activity'];
        const rows = summaries.map((u) => [
            u.email,
            u.role,
            u.totalActions.toString(),
            u.successCount.toString(),
            u.failureCount.toString(),
            this.formatDateTime(u.lastActivity),
        ]);

        const csvContent = [headers, ...rows]
            .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(','))
            .join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `user-activity-report-${new Date().toISOString().slice(0, 10)}.csv`;
        link.click();
        window.URL.revokeObjectURL(url);

        this.messageService.add({
            severity: 'success',
            summary: 'Export Complete',
            detail: `Exported ${summaries.length} user summaries`,
        });
    }
}



