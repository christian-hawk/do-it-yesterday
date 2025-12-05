import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { DropdownModule } from 'primeng/dropdown';
import { CalendarModule } from 'primeng/calendar';
import { ToastModule } from 'primeng/toast';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { DialogModule } from 'primeng/dialog';
import { ChartModule } from 'primeng/chart';
import { HeaderComponent } from '@/app/shared/components';
import { AuditLogService, AuditLog } from '@/app/core/services';

@Component({
    selector: 'qc-system-audit-log',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        ButtonModule,
        TableModule,
        InputTextModule,
        DropdownModule,
        CalendarModule,
        ToastModule,
        TagModule,
        TooltipModule,
        DialogModule,
        ChartModule,
        HeaderComponent,
    ],
    providers: [MessageService],
    template: `
        <qc-header title="System Audit Log">
            <div class="flex gap-4">
                <p-button
                    label="Export CSV"
                    icon="pi pi-download"
                    severity="secondary"
                    variant="outlined"
                    (click)="exportToCsv()"
                    [disabled]="loading() || filteredLogs().length === 0"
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
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Total Events</p>
                            <p class="text-2xl font-bold text-gray-800">{{ totalLogs() }}</p>
                        </div>
                        <div class="p-3 bg-purple-50 rounded-lg">
                            <i class="pi pi-history text-purple-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Successful</p>
                            <p class="text-2xl font-bold text-emerald-600">{{ successCount() }}</p>
                        </div>
                        <div class="p-3 bg-emerald-50 rounded-lg">
                            <i class="pi pi-check-circle text-emerald-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Failed</p>
                            <p class="text-2xl font-bold text-red-600">{{ failureCount() }}</p>
                        </div>
                        <div class="p-3 bg-red-50 rounded-lg">
                            <i class="pi pi-times-circle text-red-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Unique Users</p>
                            <p class="text-2xl font-bold text-blue-600">{{ uniqueUsers() }}</p>
                        </div>
                        <div class="p-3 bg-blue-50 rounded-lg">
                            <i class="pi pi-users text-blue-600 text-xl"></i>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Charts Section -->
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">Events by Action Type</h3>
                    <div style="height: 280px">
                        <p-chart type="doughnut" [data]="actionTypeChart()" [options]="pieChartOptions" />
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">Activity Over Time</h3>
                    <div style="height: 280px">
                        <p-chart type="line" [data]="timelineChart()" [options]="lineChartOptions" />
                    </div>
                </div>
            </div>

            <!-- Main Table -->
            <div class="border border-neutral-150 rounded-lg overflow-hidden shadow-qc bg-white">
                <div class="p-6">
                    <!-- Filters -->
                    <form [formGroup]="filterForm" class="mb-6">
                        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Search</label>
                                <input
                                    type="text"
                                    pInputText
                                    placeholder="Search logs..."
                                    class="w-full"
                                    formControlName="searchTerm"
                                />
                            </div>
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Action Type</label>
                                <p-dropdown
                                    [options]="actionTypeOptions()"
                                    formControlName="action"
                                    placeholder="All actions"
                                    [showClear]="true"
                                    [filter]="true"
                                    styleClass="w-full"
                                />
                            </div>
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Subject Type</label>
                                <p-dropdown
                                    [options]="subjectTypeOptions()"
                                    formControlName="subjectType"
                                    placeholder="All subjects"
                                    [showClear]="true"
                                    styleClass="w-full"
                                />
                            </div>
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Outcome</label>
                                <p-dropdown
                                    [options]="outcomeOptions"
                                    formControlName="outcome"
                                    placeholder="All outcomes"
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
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Date Range</label>
                                <p-calendar
                                    formControlName="dateRange"
                                    selectionMode="range"
                                    placeholder="Select date range"
                                    [showIcon]="true"
                                    styleClass="w-full"
                                    dateFormat="yy-mm-dd"
                                />
                            </div>
                        </div>
                    </form>

                    <!-- Data Table -->
                    <p-table
                        [value]="filteredLogs()"
                        [paginator]="true"
                        [rows]="20"
                        [rowsPerPageOptions]="[20, 50, 100]"
                        [showCurrentPageReport]="true"
                        currentPageReportTemplate="Showing {first} to {last} of {totalRecords} events"
                        styleClass="p-datatable-sm"
                        responsiveLayout="scroll"
                        [loading]="loading()"
                        [sortField]="'createdAt'"
                        [sortOrder]="-1"
                    >
                        <ng-template pTemplate="header">
                            <tr>
                                <th pSortableColumn="createdAt" style="width: 160px">
                                    Timestamp <p-sortIcon field="createdAt" />
                                </th>
                                <th pSortableColumn="action" style="width: 200px">
                                    Action <p-sortIcon field="action" />
                                </th>
                                <th>Actor</th>
                                <th pSortableColumn="subjectType" style="width: 120px">
                                    Subject <p-sortIcon field="subjectType" />
                                </th>
                                <th style="width: 100px">Outcome</th>
                                <th style="width: 120px">IP Address</th>
                                <th style="width: 60px"></th>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="body" let-log>
                            <tr [ngClass]="{ 'bg-red-50': log.outcome === 'FAILURE' }">
                                <td>
                                    <span class="text-sm font-mono">
                                        {{ formatDateTime(log.createdAt) }}
                                    </span>
                                </td>
                                <td>
                                    <p-tag
                                        [value]="getActionLabel(log.action)"
                                        [severity]="getActionSeverity(log.action)"
                                        styleClass="text-xs"
                                    />
                                </td>
                                <td>
                                    <div>
                                        <span class="font-medium text-sm">
                                            {{ log.actorUser?.email || 'System' }}
                                        </span>
                                        <span class="block text-xs text-gray-400">
                                            {{ log.actorUser?.role || log.actorType }}
                                        </span>
                                    </div>
                                </td>
                                <td>
                                    <span class="text-sm">{{ log.subjectType }}</span>
                                    <span class="block text-xs text-gray-400 font-mono">
                                        {{ log.subjectId.slice(0, 8) }}...
                                    </span>
                                </td>
                                <td>
                                    <p-tag
                                        [value]="log.outcome"
                                        [severity]="log.outcome === 'SUCCESS' ? 'success' : 'danger'"
                                        styleClass="text-xs"
                                    />
                                </td>
                                <td>
                                    <span class="text-xs font-mono text-gray-500">
                                        {{ log.ipAddress || '—' }}
                                    </span>
                                </td>
                                <td>
                                    <p-button
                                        icon="pi pi-eye"
                                        variant="text"
                                        severity="secondary"
                                        size="small"
                                        (click)="viewDetails(log)"
                                        [pTooltip]="'View details'"
                                    />
                                </td>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="emptymessage">
                            <tr>
                                <td colspan="7" class="text-center py-12">
                                    <div class="text-gray-500">
                                        <i class="pi pi-history text-4xl mb-3 block"></i>
                                        <p class="text-lg font-medium">No audit logs found</p>
                                        <p class="text-sm mt-1">Try adjusting your filters</p>
                                    </div>
                                </td>
                            </tr>
                        </ng-template>
                    </p-table>
                </div>
            </div>
        </div>

        <!-- Detail Dialog -->
        <p-dialog
            [(visible)]="detailDialogVisible"
            header="Audit Log Details"
            [modal]="true"
            [style]="{ width: '700px' }"
            [draggable]="false"
            [resizable]="false"
        >
            @if (selectedLog()) {
                <div class="space-y-6">
                    <!-- Basic Info -->
                    <div class="grid grid-cols-2 gap-4">
                        <div>
                            <span class="text-xs text-gray-500 block mb-1">Action</span>
                            <p-tag
                                [value]="getActionLabel(selectedLog()!.action)"
                                [severity]="getActionSeverity(selectedLog()!.action)"
                            />
                        </div>
                        <div>
                            <span class="text-xs text-gray-500 block mb-1">Outcome</span>
                            <p-tag
                                [value]="selectedLog()!.outcome"
                                [severity]="selectedLog()!.outcome === 'SUCCESS' ? 'success' : 'danger'"
                            />
                        </div>
                        <div>
                            <span class="text-xs text-gray-500 block mb-1">Timestamp</span>
                            <span class="font-mono text-sm">{{ formatDateTime(selectedLog()!.createdAt) }}</span>
                        </div>
                        <div>
                            <span class="text-xs text-gray-500 block mb-1">IP Address</span>
                            <span class="font-mono text-sm">{{ selectedLog()!.ipAddress || '—' }}</span>
                        </div>
                    </div>

                    <!-- Actor Info -->
                    <div class="bg-gray-50 p-4 rounded-lg">
                        <h4 class="text-sm font-semibold text-gray-700 mb-3">Actor</h4>
                        <div class="grid grid-cols-2 gap-4 text-sm">
                            <div>
                                <span class="text-gray-500">Email:</span>
                                <span class="ml-2 font-medium">{{ selectedLog()!.actorUser?.email || 'System' }}</span>
                            </div>
                            <div>
                                <span class="text-gray-500">Role:</span>
                                <span class="ml-2">{{ selectedLog()!.actorUser?.role || selectedLog()!.actorType }}</span>
                            </div>
                        </div>
                    </div>

                    <!-- Subject Info -->
                    <div class="bg-gray-50 p-4 rounded-lg">
                        <h4 class="text-sm font-semibold text-gray-700 mb-3">Subject</h4>
                        <div class="grid grid-cols-2 gap-4 text-sm">
                            <div>
                                <span class="text-gray-500">Type:</span>
                                <span class="ml-2 font-medium">{{ selectedLog()!.subjectType }}</span>
                            </div>
                            <div>
                                <span class="text-gray-500">ID:</span>
                                <span class="ml-2 font-mono text-xs">{{ selectedLog()!.subjectId }}</span>
                            </div>
                        </div>
                    </div>

                    <!-- User Agent -->
                    @if (selectedLog()!.userAgent?.parsedUserAgent) {
                        <div class="bg-gray-50 p-4 rounded-lg">
                            <h4 class="text-sm font-semibold text-gray-700 mb-2">Device</h4>
                            <span class="text-sm text-gray-600">{{ selectedLog()!.userAgent?.parsedUserAgent }}</span>
                        </div>
                    }

                    <!-- Details -->
                    @if (selectedLog()!.details) {
                        <div class="bg-gray-50 p-4 rounded-lg">
                            <h4 class="text-sm font-semibold text-gray-700 mb-3">Details</h4>
                            @if (selectedLog()!.details!['changedFields']) {
                                <div class="mb-3">
                                    <span class="text-xs text-gray-500">Changed Fields:</span>
                                    <div class="mt-1 flex flex-wrap gap-1">
                                        @for (field of selectedLog()!.details!['changedFields']; track field) {
                                            <span class="px-2 py-0.5 bg-blue-100 text-blue-700 text-xs rounded">
                                                {{ field }}
                                            </span>
                                        }
                                    </div>
                                </div>
                            }
                            @if (selectedLog()!.details!['changes']) {
                                <div class="space-y-2">
                                    @for (change of getChanges(selectedLog()!.details!['changes']); track change.field) {
                                        <div class="bg-white p-3 rounded border">
                                            <span class="font-medium text-sm">{{ change.field }}</span>
                                            <div class="grid grid-cols-2 gap-4 mt-2 text-xs">
                                                <div>
                                                    <span class="text-gray-500">Before:</span>
                                                    <span class="block text-red-600">{{ formatValue(change.old) }}</span>
                                                </div>
                                                <div>
                                                    <span class="text-gray-500">After:</span>
                                                    <span class="block text-green-600">{{ formatValue(change.new) }}</span>
                                                </div>
                                            </div>
                                        </div>
                                    }
                                </div>
                            }
                            @if (!selectedLog()!.details!['changedFields'] && !selectedLog()!.details!['changes']) {
                                <pre class="text-xs bg-white p-3 rounded border overflow-auto max-h-40">{{ formatJson(selectedLog()!.details) }}</pre>
                            }
                        </div>
                    }

                    <!-- Request Info -->
                    @if (selectedLog()!.requestId || selectedLog()!.correlationId) {
                        <div class="text-xs text-gray-400 space-y-1">
                            @if (selectedLog()!.requestId) {
                                <div>Request ID: <span class="font-mono">{{ selectedLog()!.requestId }}</span></div>
                            }
                            @if (selectedLog()!.correlationId) {
                                <div>Correlation ID: <span class="font-mono">{{ selectedLog()!.correlationId }}</span></div>
                            }
                        </div>
                    }
                </div>
            }
        </p-dialog>

        <p-toast position="bottom-right" />
    `,
})
export class SystemAuditLogComponent implements OnInit {
    private auditLogService = inject(AuditLogService);
    private messageService = inject(MessageService);
    private fb = inject(FormBuilder);

    logs = signal<AuditLog[]>([]);
    filteredLogs = signal<AuditLog[]>([]);
    loading = signal(false);
    filterForm: FormGroup;
    detailDialogVisible = false;
    selectedLog = signal<AuditLog | null>(null);

    outcomeOptions = [
        { label: 'Success', value: 'SUCCESS' },
        { label: 'Failure', value: 'FAILURE' },
    ];

    // Computed statistics
    totalLogs = computed(() => this.filteredLogs().length);
    
    successCount = computed(() =>
        this.filteredLogs().filter((l) => l.outcome === 'SUCCESS').length,
    );

    failureCount = computed(() =>
        this.filteredLogs().filter((l) => l.outcome === 'FAILURE').length,
    );

    uniqueUsers = computed(() => {
        const users = new Set(this.filteredLogs().map((l) => l.actorUser?.email).filter(Boolean));
        return users.size;
    });

    // Chart data
    actionTypeChart = computed(() => {
        const logs = this.filteredLogs();
        const counts: Record<string, number> = {};
        logs.forEach(l => { counts[l.action] = (counts[l.action] || 0) + 1; });
        const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 8);
        const colors = ['#3b82f6', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899', '#84cc16'];
        return { labels: sorted.map(([k]) => k.replace(/_/g, ' ')), datasets: [{ data: sorted.map(([, v]) => v), backgroundColor: colors, borderWidth: 0 }] };
    });

    timelineChart = computed(() => {
        const logs = this.filteredLogs();
        const dayCounts: Record<string, number> = {};
        const days: string[] = [];
        for (let i = 6; i >= 0; i--) {
            const date = new Date(); date.setDate(date.getDate() - i);
            const key = date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
            days.push(key); dayCounts[key] = 0;
        }
        logs.forEach(l => {
            const date = new Date(l.createdAt);
            const key = date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
            if (dayCounts[key] !== undefined) dayCounts[key]++;
        });
        return { labels: days, datasets: [{ label: 'Events', data: days.map(d => dayCounts[d]), borderColor: '#3b82f6', backgroundColor: 'rgba(59, 130, 246, 0.1)', tension: 0.3, fill: true }] };
    });

    pieChartOptions = { responsive: true, maintainAspectRatio: false, cutout: '60%', plugins: { legend: { position: 'right' as const, labels: { usePointStyle: true, padding: 12 } } } };
    lineChartOptions = { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, grid: { color: '#f3f4f6' } }, x: { grid: { display: false } } } };

    actionTypeOptions = computed(() => {
        const actions = new Set<string>();
        this.logs().forEach((l) => actions.add(l.action));
        return Array.from(actions)
            .sort()
            .map((a) => ({ label: this.getActionLabel(a), value: a }));
    });

    subjectTypeOptions = computed(() => {
        const types = new Set<string>();
        this.logs().forEach((l) => types.add(l.subjectType));
        return Array.from(types)
            .sort()
            .map((t) => ({ label: t, value: t }));
    });

    constructor() {
        this.filterForm = this.fb.group({
            searchTerm: [''],
            action: [null],
            subjectType: [null],
            outcome: [null],
            dateRange: [null],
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
                // If no data returned, use sample data for demonstration
                if (data.length === 0) {
                    this.logs.set(this.getSampleData());
                    this.messageService.add({
                        severity: 'info',
                        summary: 'Sample Data',
                        detail: 'Showing sample audit logs for demonstration',
                        life: 3000,
                    });
                } else {
                    this.logs.set(data);
                }
                this.applyFilters();
                this.loading.set(false);
            },
        ).catch((error: unknown) => {
            console.error('Error loading audit logs:', error);
            // Load sample data on error for demonstration
            this.logs.set(this.getSampleData());
            this.applyFilters();
            this.loading.set(false);
            this.messageService.add({
                severity: 'info',
                summary: 'Sample Data',
                detail: 'Showing sample audit logs for demonstration',
                life: 3000,
            });
        });
    }

    private getSampleData(): AuditLog[] {
        const now = new Date();
        const sampleUsers = [
            { email: 'jason.cisarello@teammateai.com', role: 'System Administrator' },
            { email: 'natnael@sonofacoder.com', role: 'Quality Control Officer' },
            { email: 'samir@sonofacoder.com', role: 'Disposition Consultant' },
        ];
        const sampleActions = [
            'LOGIN_FAILED', 'ACCOUNT_ACTIVATED', 'ADMIN_ROLE_ASSIGNED', 
            'SYSTEM_CONFIG_CHANGED', 'ACCOUNT_CREATED',
        ];
        const sampleSubjects = ['user', 'shipment', 'product', 'organization'];
        const sampleIps = ['195.166.217.183', '119.73.101.218', '79.47.235.116'];

        return Array.from({ length: 28 }, (_, i) => {
            const user = sampleUsers[i % sampleUsers.length];
            const action = sampleActions[i % sampleActions.length];
            const subject = sampleSubjects[i % sampleSubjects.length];
            const daysAgo = Math.floor(i / 3);
            const createdAt = new Date(now.getTime() - daysAgo * 24 * 60 * 60 * 1000 - i * 3600000);
            
            return {
                id: `sample-${i}`,
                createdAt: createdAt.toISOString(),
                actorUserId: `user-${i % 3}`,
                actorType: 'USER' as const,
                subjectType: subject,
                subjectId: `${subject}-${crypto.randomUUID()}`,
                action: action,
                outcome: action.includes('FAILED') ? 'FAILURE' as const : 'SUCCESS' as const,
                ipAddress: sampleIps[i % sampleIps.length],
                userAgentId: null,
                requestId: null,
                correlationId: null,
                details: action === 'SYSTEM_CONFIG_CHANGED' ? {
                    event: 'SHIPMENT_CREATED',
                    payload: { shipmentRef: `SHP-${1000 + i}` }
                } : null,
                actorUser: user as any,
                userAgent: undefined,
            } as AuditLog;
        });
    }

    applyFilters(): void {
        const { searchTerm, action, subjectType, outcome, dateRange } = this.filterForm.value;
        let filtered = [...this.logs()];

        // Search filter
        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            filtered = filtered.filter(
                (l) =>
                    (l.actorUser?.email || '').toLowerCase().includes(term) ||
                    l.action.toLowerCase().includes(term) ||
                    l.subjectType.toLowerCase().includes(term) ||
                    l.subjectId.toLowerCase().includes(term) ||
                    (l.ipAddress || '').toLowerCase().includes(term),
            );
        }

        // Action filter
        if (action) {
            filtered = filtered.filter((l) => l.action === action);
        }

        // Subject type filter
        if (subjectType) {
            filtered = filtered.filter((l) => l.subjectType === subjectType);
        }

        // Outcome filter
        if (outcome) {
            filtered = filtered.filter((l) => l.outcome === outcome);
        }

        // Date range filter
        if (dateRange && dateRange.length === 2 && dateRange[0] && dateRange[1]) {
            const startDate = new Date(dateRange[0]);
            const endDate = new Date(dateRange[1]);
            endDate.setHours(23, 59, 59, 999);

            filtered = filtered.filter((l) => {
                const createdAt = new Date(l.createdAt);
                return createdAt >= startDate && createdAt <= endDate;
            });
        }

        this.filteredLogs.set(filtered);
    }

    clearFilters(): void {
        this.filterForm.reset();
    }

    getActionLabel(action: string): string {
        return action
            .replace(/_/g, ' ')
            .toLowerCase()
            .replace(/\b\w/g, (c) => c.toUpperCase());
    }

    getActionSeverity(action: string): 'success' | 'info' | 'warning' | 'danger' | 'secondary' {
        if (action.includes('CREATED') || action.includes('ACTIVATED')) return 'success';
        if (action.includes('DELETED') || action.includes('FAILED')) return 'danger';
        if (action.includes('UPDATED') || action.includes('CHANGED')) return 'info';
        if (action.includes('ADMIN')) return 'warning';
        return 'secondary';
    }

    formatDateTime(date: string | Date): string {
        if (!date) return '—';
        return new Date(date).toLocaleString('en-CA', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false,
        });
    }

    viewDetails(log: AuditLog): void {
        this.selectedLog.set(log);
        this.detailDialogVisible = true;
    }

    getChanges(changes: Record<string, any>): Array<{ field: string; old: any; new: any }> {
        if (!changes) return [];
        return Object.entries(changes).map(([field, change]: [string, any]) => ({
            field,
            old: change.old,
            new: change.new,
        }));
    }

    formatValue(value: any): string {
        if (value === null || value === undefined) return 'N/A';
        if (typeof value === 'boolean') return value ? 'Yes' : 'No';
        if (typeof value === 'string' && value.match(/^\d{4}-\d{2}-\d{2}T/)) {
            return this.formatDateTime(value);
        }
        return String(value);
    }

    formatJson(obj: any): string {
        try {
            return JSON.stringify(obj, null, 2);
        } catch {
            return String(obj);
        }
    }

    exportToCsv(): void {
        const logs = this.filteredLogs();
        const headers = [
            'Timestamp',
            'Action',
            'Outcome',
            'Actor Email',
            'Actor Role',
            'Actor Type',
            'Subject Type',
            'Subject ID',
            'IP Address',
            'Request ID',
        ];

        const rows = logs.map((l) => [
            this.formatDateTime(l.createdAt),
            l.action,
            l.outcome,
            l.actorUser?.email || '',
            l.actorUser?.role || '',
            l.actorType,
            l.subjectType,
            l.subjectId,
            l.ipAddress || '',
            l.requestId || '',
        ]);

        const csvContent = [headers, ...rows]
            .map((row) =>
                row
                    .map((cell) => {
                        const escaped = cell.replace(/"/g, '""');
                        if (escaped.includes(',') || escaped.includes('"') || escaped.includes('\n')) {
                            return `"${escaped}"`;
                        }
                        return escaped;
                    })
                    .join(','),
            )
            .join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `system-audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
        link.click();
        window.URL.revokeObjectURL(url);

        this.messageService.add({
            severity: 'success',
            summary: 'Export Complete',
            detail: `Exported ${logs.length} events to CSV`,
        });
    }
}



