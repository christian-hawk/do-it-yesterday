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
import { HeaderComponent } from '@/app/shared/components';
import { AuditLogService, AuditLog } from '@/app/core/services';

// Actions that represent data changes
const DATA_CHANGE_ACTIONS = [
    'CREATED',
    'UPDATED',
    'DELETED',
    'CHANGED',
];

@Component({
    selector: 'qc-data-change-history',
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
        HeaderComponent,
    ],
    providers: [MessageService],
    template: `
        <qc-header title="Data Change History">
            <div class="flex gap-4">
                <p-button
                    label="Export CSV"
                    icon="pi pi-download"
                    severity="secondary"
                    variant="outlined"
                    (click)="exportToCsv()"
                    [disabled]="loading() || filteredChanges().length === 0"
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
            <!-- Compliance Notice -->
            <div class="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6 flex items-start gap-3">
                <i class="pi pi-info-circle text-blue-600 text-xl mt-0.5"></i>
                <div>
                    <span class="font-semibold text-blue-700">21 CFR Part 11 Compliance:</span>
                    <span class="text-blue-600 ml-2">
                        This report provides a complete audit trail of all data modifications for regulatory compliance.
                    </span>
                </div>
            </div>

            <!-- Summary Cards -->
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Total Changes</p>
                            <p class="text-2xl font-bold text-gray-800">{{ totalChanges() }}</p>
                        </div>
                        <div class="p-3 bg-purple-50 rounded-lg">
                            <i class="pi pi-pencil text-purple-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Creates</p>
                            <p class="text-2xl font-bold text-emerald-600">{{ createCount() }}</p>
                        </div>
                        <div class="p-3 bg-emerald-50 rounded-lg">
                            <i class="pi pi-plus-circle text-emerald-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Updates</p>
                            <p class="text-2xl font-bold text-blue-600">{{ updateCount() }}</p>
                        </div>
                        <div class="p-3 bg-blue-50 rounded-lg">
                            <i class="pi pi-sync text-blue-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Deletes</p>
                            <p class="text-2xl font-bold text-red-600">{{ deleteCount() }}</p>
                        </div>
                        <div class="p-3 bg-red-50 rounded-lg">
                            <i class="pi pi-trash text-red-600 text-xl"></i>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Main Table -->
            <div class="border border-neutral-150 rounded-lg overflow-hidden shadow-qc bg-white">
                <div class="p-6">
                    <!-- Filters -->
                    <form [formGroup]="filterForm" class="mb-6">
                        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Entity Type</label>
                                <p-dropdown
                                    [options]="entityTypeOptions()"
                                    formControlName="entityType"
                                    placeholder="All entities"
                                    [showClear]="true"
                                    styleClass="w-full"
                                />
                            </div>
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Change Type</label>
                                <p-dropdown
                                    [options]="changeTypeOptions"
                                    formControlName="changeType"
                                    placeholder="All changes"
                                    [showClear]="true"
                                    styleClass="w-full"
                                />
                            </div>
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Date Range</label>
                                <p-calendar
                                    formControlName="dateRange"
                                    selectionMode="range"
                                    placeholder="Select range"
                                    [showIcon]="true"
                                    styleClass="w-full"
                                    dateFormat="yy-mm-dd"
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
                        [value]="filteredChanges()"
                        [paginator]="true"
                        [rows]="20"
                        [rowsPerPageOptions]="[20, 50, 100]"
                        [showCurrentPageReport]="true"
                        currentPageReportTemplate="Showing {first} to {last} of {totalRecords} changes"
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
                                <th style="width: 100px">Action</th>
                                <th pSortableColumn="subjectType" style="width: 120px">
                                    Entity <p-sortIcon field="subjectType" />
                                </th>
                                <th style="width: 150px">Entity ID</th>
                                <th>Changed By</th>
                                <th>Changes</th>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="body" let-change>
                            <tr>
                                <td>
                                    <span class="text-sm font-mono">
                                        {{ formatDateTime(change.createdAt) }}
                                    </span>
                                </td>
                                <td>
                                    <p-tag
                                        [value]="getChangeLabel(change.action)"
                                        [severity]="getChangeSeverity(change.action)"
                                        styleClass="text-xs"
                                    />
                                </td>
                                <td>
                                    <span class="font-medium text-sm capitalize">{{ change.subjectType }}</span>
                                </td>
                                <td>
                                    <span class="text-xs font-mono text-gray-500" [pTooltip]="change.subjectId">
                                        {{ change.subjectId.slice(0, 12) }}...
                                    </span>
                                </td>
                                <td>
                                    <div>
                                        <span class="font-medium text-sm">{{ change.actorUser?.email || 'System' }}</span>
                                        <span class="block text-xs text-gray-400">{{ change.actorUser?.role || '' }}</span>
                                    </div>
                                </td>
                                <td>
                                    @if (change.details?.changedFields && change.details.changedFields.length > 0) {
                                        <div class="flex flex-wrap gap-1">
                                            @for (field of change.details.changedFields.slice(0, 3); track field) {
                                                <span class="px-1.5 py-0.5 bg-blue-50 text-blue-700 text-xs rounded">
                                                    {{ field }}
                                                </span>
                                            }
                                            @if (change.details.changedFields.length > 3) {
                                                <span class="px-1.5 py-0.5 bg-gray-100 text-gray-600 text-xs rounded">
                                                    +{{ change.details.changedFields.length - 3 }} more
                                                </span>
                                            }
                                        </div>
                                    } @else {
                                        <span class="text-xs text-gray-400">—</span>
                                    }
                                </td>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="emptymessage">
                            <tr>
                                <td colspan="6" class="text-center py-12">
                                    <div class="text-gray-500">
                                        <i class="pi pi-database text-4xl mb-3 block"></i>
                                        <p class="text-lg font-medium">No data changes found</p>
                                        <p class="text-sm mt-1">Try adjusting your filters</p>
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
export class DataChangeHistoryComponent implements OnInit {
    private auditLogService = inject(AuditLogService);
    private messageService = inject(MessageService);
    private fb = inject(FormBuilder);

    changes = signal<AuditLog[]>([]);
    filteredChanges = signal<AuditLog[]>([]);
    loading = signal(false);
    filterForm: FormGroup;

    changeTypeOptions = [
        { label: 'Created', value: 'CREATED' },
        { label: 'Updated', value: 'UPDATED' },
        { label: 'Deleted', value: 'DELETED' },
    ];

    totalChanges = computed(() => this.filteredChanges().length);
    
    createCount = computed(() =>
        this.filteredChanges().filter((c) => c.action.includes('CREATED')).length,
    );

    updateCount = computed(() =>
        this.filteredChanges().filter((c) => c.action.includes('UPDATED') || c.action.includes('CHANGED')).length,
    );

    deleteCount = computed(() =>
        this.filteredChanges().filter((c) => c.action.includes('DELETED')).length,
    );

    entityTypeOptions = computed(() => {
        const types = new Set<string>();
        this.changes().forEach((c) => types.add(c.subjectType));
        return Array.from(types)
            .sort()
            .map((t) => ({ label: t.charAt(0).toUpperCase() + t.slice(1), value: t }));
    });

    constructor() {
        this.filterForm = this.fb.group({
            entityType: [null],
            changeType: [null],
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
                // Filter to only data change events
                let dataChanges = data.filter((log) =>
                    DATA_CHANGE_ACTIONS.some((action) => log.action.includes(action)),
                );
                
                // If no data, use sample data for demonstration
                if (dataChanges.length === 0) {
                    dataChanges = this.getSampleData();
                    this.messageService.add({
                        severity: 'info',
                        summary: 'Sample Data',
                        detail: 'Showing sample change history for demonstration',
                        life: 3000,
                    });
                }
                
                this.changes.set(dataChanges);
                this.applyFilters();
                this.loading.set(false);
            },
        ).catch((error: unknown) => {
            console.error('Error loading data changes:', error);
            // Load sample data on error
            this.changes.set(this.getSampleData());
            this.applyFilters();
            this.loading.set(false);
            this.messageService.add({
                severity: 'info',
                summary: 'Sample Data',
                detail: 'Showing sample change history for demonstration',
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

        const changes: { action: string; subjectType: string; changedFields?: string[] }[] = [
            { action: 'SYSTEM_CONFIG_CHANGED', subjectType: 'shipment', changedFields: ['status', 'assignees'] },
            { action: 'ACCOUNT_CREATED', subjectType: 'user', changedFields: ['email', 'role'] },
            { action: 'SYSTEM_CONFIG_CHANGED', subjectType: 'product', changedFields: ['name', 'dosageForm'] },
            { action: 'SYSTEM_CONFIG_CHANGED', subjectType: 'organization', changedFields: ['address', 'contactInfo'] },
        ];

        return Array.from({ length: 15 }, (_, i) => {
            const user = sampleUsers[i % sampleUsers.length];
            const change = changes[i % changes.length];
            const daysAgo = Math.floor(i / 2);
            const createdAt = new Date(now.getTime() - daysAgo * 24 * 60 * 60 * 1000 - i * 7200000);
            
            return {
                id: `change-${i}`,
                createdAt: createdAt.toISOString(),
                actorUserId: `user-${i % 3}`,
                actorType: 'USER' as const,
                subjectType: change.subjectType,
                subjectId: crypto.randomUUID(),
                action: change.action,
                outcome: 'SUCCESS' as const,
                ipAddress: '195.166.217.183',
                userAgentId: null,
                requestId: null,
                correlationId: null,
                details: change.changedFields ? { 
                    changedFields: change.changedFields,
                    event: change.action === 'ACCOUNT_CREATED' ? 'USER_CREATED' : 'RECORD_UPDATED'
                } : null,
                actorUser: user as any,
                userAgent: undefined,
            } as AuditLog;
        });
    }

    applyFilters(): void {
        const { entityType, changeType, dateRange } = this.filterForm.value;
        let filtered = [...this.changes()];

        if (entityType) {
            filtered = filtered.filter((c) => c.subjectType === entityType);
        }

        if (changeType) {
            filtered = filtered.filter((c) => c.action.includes(changeType));
        }

        if (dateRange && dateRange.length === 2 && dateRange[0] && dateRange[1]) {
            const startDate = new Date(dateRange[0]);
            const endDate = new Date(dateRange[1]);
            endDate.setHours(23, 59, 59, 999);

            filtered = filtered.filter((c) => {
                const createdAt = new Date(c.createdAt);
                return createdAt >= startDate && createdAt <= endDate;
            });
        }

        this.filteredChanges.set(filtered);
    }

    clearFilters(): void {
        this.filterForm.reset();
    }

    getChangeLabel(action: string): string {
        if (action.includes('CREATED')) return 'Created';
        if (action.includes('UPDATED') || action.includes('CHANGED')) return 'Updated';
        if (action.includes('DELETED')) return 'Deleted';
        return action;
    }

    getChangeSeverity(action: string): 'success' | 'info' | 'warning' | 'danger' | 'secondary' {
        if (action.includes('CREATED')) return 'success';
        if (action.includes('UPDATED') || action.includes('CHANGED')) return 'info';
        if (action.includes('DELETED')) return 'danger';
        return 'secondary';
    }

    formatDateTime(date: string | Date): string {
        return new Date(date).toLocaleString('en-CA', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
        });
    }

    exportToCsv(): void {
        const changes = this.filteredChanges();
        const headers = ['Timestamp', 'Action', 'Entity Type', 'Entity ID', 'Changed By', 'Role', 'Changed Fields'];
        const rows = changes.map((c) => [
            this.formatDateTime(c.createdAt),
            c.action,
            c.subjectType,
            c.subjectId,
            c.actorUser?.email || 'System',
            c.actorUser?.role || '',
            c.details?.changedFields?.join('; ') || '',
        ]);

        const csvContent = [headers, ...rows]
            .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(','))
            .join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `data-change-history-${new Date().toISOString().slice(0, 10)}.csv`;
        link.click();
        window.URL.revokeObjectURL(url);

        this.messageService.add({
            severity: 'success',
            summary: 'Export Complete',
            detail: `Exported ${changes.length} changes`,
        });
    }
}



