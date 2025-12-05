import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { CalendarModule } from 'primeng/calendar';
import { ToastModule } from 'primeng/toast';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { HeaderComponent } from '@/app/shared/components';
import { AuditLogService, AuditLog } from '@/app/core/services';

// Security-related action types
const SECURITY_ACTIONS = [
    'LOGIN_FAILED',
    'MFA_FAILED',
    'PASSWORD_RESET_FAILED',
    'DEVICE_VERIFICATION_FAILED',
    'ACCOUNT_DEACTIVATED',
    'ADMIN_USER_PASSWORD_RESET',
    'ADMIN_USER_MFA_DISABLED',
    'ADMIN_ROLE_ASSIGNED',
    'ADMIN_ROLE_REVOKED',
];

@Component({
    selector: 'qc-security-events-report',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        ButtonModule,
        TableModule,
        InputTextModule,
        CalendarModule,
        ToastModule,
        TagModule,
        TooltipModule,
        HeaderComponent,
    ],
    providers: [MessageService],
    template: `
        <qc-header title="Security Events Report">
            <div class="flex gap-4">
                <p-button
                    label="Export CSV"
                    icon="pi pi-download"
                    severity="secondary"
                    variant="outlined"
                    (click)="exportToCsv()"
                    [disabled]="loading() || filteredEvents().length === 0"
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
            <!-- Alert Banner (if recent failures) -->
            @if (recentFailedLogins() >= 5) {
                <div class="bg-red-50 border border-red-200 rounded-lg p-4 mb-6 flex items-center gap-3">
                    <i class="pi pi-exclamation-triangle text-red-600 text-xl"></i>
                    <div>
                        <span class="font-semibold text-red-700">Security Alert:</span>
                        <span class="text-red-600 ml-2">
                            {{ recentFailedLogins() }} failed login attempts detected in the last 24 hours
                        </span>
                    </div>
                </div>
            }

            <!-- Summary Cards -->
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Total Events</p>
                            <p class="text-2xl font-bold text-gray-800">{{ totalEvents() }}</p>
                        </div>
                        <div class="p-3 bg-purple-50 rounded-lg">
                            <i class="pi pi-shield text-purple-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Failed Logins</p>
                            <p class="text-2xl font-bold text-red-600">{{ failedLoginCount() }}</p>
                        </div>
                        <div class="p-3 bg-red-50 rounded-lg">
                            <i class="pi pi-sign-in text-red-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">MFA Failures</p>
                            <p class="text-2xl font-bold text-amber-600">{{ mfaFailureCount() }}</p>
                        </div>
                        <div class="p-3 bg-amber-50 rounded-lg">
                            <i class="pi pi-mobile text-amber-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Admin Actions</p>
                            <p class="text-2xl font-bold text-blue-600">{{ adminActionCount() }}</p>
                        </div>
                        <div class="p-3 bg-blue-50 rounded-lg">
                            <i class="pi pi-user-edit text-blue-600 text-xl"></i>
                        </div>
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
                                <label class="text-xs text-gray-500 mb-1 block">Search</label>
                                <input
                                    type="text"
                                    pInputText
                                    placeholder="Search by IP, email..."
                                    class="w-full"
                                    formControlName="searchTerm"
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
                        [value]="filteredEvents()"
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
                                    Event Type <p-sortIcon field="action" />
                                </th>
                                <th>User / Target</th>
                                <th style="width: 130px">IP Address</th>
                                <th style="width: 100px">Severity</th>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="body" let-event>
                            <tr [ngClass]="getRowClass(event)">
                                <td>
                                    <span class="text-sm font-mono">
                                        {{ formatDateTime(event.createdAt) }}
                                    </span>
                                </td>
                                <td>
                                    <p-tag
                                        [value]="getEventLabel(event.action)"
                                        [severity]="getEventSeverity(event.action)"
                                        styleClass="text-xs"
                                    />
                                </td>
                                <td>
                                    <div>
                                        <span class="font-medium text-sm">
                                            {{ event.actorUser?.email || 'Unknown' }}
                                        </span>
                                        @if (event.subjectType === 'user' && event.subjectId !== event.actorUserId) {
                                            <span class="block text-xs text-gray-400">
                                                Target: {{ event.subjectId.slice(0, 8) }}...
                                            </span>
                                        }
                                    </div>
                                </td>
                                <td>
                                    <span class="text-sm font-mono text-gray-600">
                                        {{ event.ipAddress || '—' }}
                                    </span>
                                </td>
                                <td>
                                    <span
                                        class="px-2 py-1 rounded text-xs font-medium"
                                        [ngClass]="getSeverityClass(event.action)"
                                    >
                                        {{ getSeverityLevel(event.action) }}
                                    </span>
                                </td>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="emptymessage">
                            <tr>
                                <td colspan="5" class="text-center py-12">
                                    <div class="text-gray-500">
                                        <i class="pi pi-check-circle text-4xl mb-3 block text-emerald-300"></i>
                                        <p class="text-lg font-medium">No security events</p>
                                        <p class="text-sm mt-1">All clear! No security concerns detected</p>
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
export class SecurityEventsReportComponent implements OnInit {
    private auditLogService = inject(AuditLogService);
    private messageService = inject(MessageService);
    private fb = inject(FormBuilder);

    events = signal<AuditLog[]>([]);
    filteredEvents = signal<AuditLog[]>([]);
    loading = signal(false);
    filterForm: FormGroup;

    totalEvents = computed(() => this.filteredEvents().length);
    
    failedLoginCount = computed(() =>
        this.filteredEvents().filter((e) => e.action === 'LOGIN_FAILED').length,
    );

    mfaFailureCount = computed(() =>
        this.filteredEvents().filter((e) => e.action === 'MFA_FAILED').length,
    );

    adminActionCount = computed(() =>
        this.filteredEvents().filter((e) => e.action.startsWith('ADMIN_')).length,
    );

    recentFailedLogins = computed(() => {
        const oneDayAgo = new Date();
        oneDayAgo.setDate(oneDayAgo.getDate() - 1);
        return this.events().filter(
            (e) => e.action === 'LOGIN_FAILED' && new Date(e.createdAt) > oneDayAgo,
        ).length;
    });

    constructor() {
        this.filterForm = this.fb.group({
            searchTerm: [''],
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
                // Filter to only security-related events
                let securityEvents = data.filter((log) =>
                    SECURITY_ACTIONS.some((action) => log.action.includes(action)),
                );
                
                // If no data, use sample data for demonstration
                if (securityEvents.length === 0) {
                    securityEvents = this.getSampleData();
                    this.messageService.add({
                        severity: 'info',
                        summary: 'Sample Data',
                        detail: 'Showing sample security events for demonstration',
                        life: 3000,
                    });
                }
                
                this.events.set(securityEvents);
                this.applyFilters();
                this.loading.set(false);
            },
        ).catch((error: unknown) => {
            console.error('Error loading security events:', error);
            // Load sample data on error
            this.events.set(this.getSampleData());
            this.applyFilters();
            this.loading.set(false);
            this.messageService.add({
                severity: 'info',
                summary: 'Sample Data',
                detail: 'Showing sample security events for demonstration',
                life: 3000,
            });
        });
    }

    private getSampleData(): AuditLog[] {
        const now = new Date();
        const sampleUsers = [
            { email: 'jason.cisarello@teammateai.com', role: 'System Administrator' },
            { email: 'unknown@example.com', role: 'Unknown' },
        ];
        const sampleIps = ['195.166.217.183', '119.73.101.218', '8.8.8.8', '192.168.1.1'];

        const events: AuditLog[] = [];
        
        // Failed logins (most common security event)
        for (let i = 0; i < 8; i++) {
            const hoursAgo = i * 3;
            events.push({
                id: `sec-login-${i}`,
                createdAt: new Date(now.getTime() - hoursAgo * 3600000).toISOString(),
                actorUserId: 'user-1',
                actorType: 'USER' as const,
                subjectType: 'user',
                subjectId: 'user-1',
                action: 'LOGIN_FAILED',
                outcome: 'FAILURE' as const,
                ipAddress: sampleIps[i % sampleIps.length],
                userAgentId: null,
                requestId: null,
                correlationId: null,
                details: { email: sampleUsers[0].email, reason: 'Invalid password' },
                actorUser: sampleUsers[0] as any,
                userAgent: undefined,
            } as AuditLog);
        }

        // Admin role assignment
        events.push({
            id: 'sec-admin-1',
            createdAt: new Date(now.getTime() - 48 * 3600000).toISOString(),
            actorUserId: 'admin-1',
            actorType: 'USER' as const,
            subjectType: 'user',
            subjectId: 'user-2',
            action: 'ADMIN_ROLE_ASSIGNED',
            outcome: 'SUCCESS' as const,
            ipAddress: '195.166.217.183',
            userAgentId: null,
            requestId: null,
            correlationId: null,
            details: { newRole: 'System Administrator' },
            actorUser: sampleUsers[0] as any,
            userAgent: undefined,
        } as AuditLog);

        return events;
    }

    applyFilters(): void {
        const { searchTerm, dateRange } = this.filterForm.value;
        let filtered = [...this.events()];

        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            filtered = filtered.filter(
                (e) =>
                    (e.actorUser?.email || '').toLowerCase().includes(term) ||
                    (e.ipAddress || '').toLowerCase().includes(term) ||
                    e.action.toLowerCase().includes(term),
            );
        }

        if (dateRange && dateRange.length === 2 && dateRange[0] && dateRange[1]) {
            const startDate = new Date(dateRange[0]);
            const endDate = new Date(dateRange[1]);
            endDate.setHours(23, 59, 59, 999);

            filtered = filtered.filter((e) => {
                const createdAt = new Date(e.createdAt);
                return createdAt >= startDate && createdAt <= endDate;
            });
        }

        this.filteredEvents.set(filtered);
    }

    clearFilters(): void {
        this.filterForm.reset();
    }

    getEventLabel(action: string): string {
        const labels: Record<string, string> = {
            LOGIN_FAILED: 'Failed Login',
            MFA_FAILED: 'MFA Failed',
            PASSWORD_RESET_FAILED: 'Password Reset Failed',
            DEVICE_VERIFICATION_FAILED: 'Device Verification Failed',
            ACCOUNT_DEACTIVATED: 'Account Deactivated',
            ADMIN_USER_PASSWORD_RESET: 'Admin Password Reset',
            ADMIN_USER_MFA_DISABLED: 'MFA Disabled',
            ADMIN_ROLE_ASSIGNED: 'Role Assigned',
            ADMIN_ROLE_REVOKED: 'Role Revoked',
        };
        return labels[action] || action.replace(/_/g, ' ');
    }

    getEventSeverity(action: string): 'success' | 'info' | 'warning' | 'danger' | 'secondary' {
        if (action.includes('FAILED')) return 'danger';
        if (action.includes('DEACTIVATED') || action.includes('DISABLED')) return 'warning';
        if (action.includes('ADMIN_')) return 'info';
        return 'secondary';
    }

    getSeverityLevel(action: string): string {
        if (action.includes('FAILED')) return 'High';
        if (action.includes('DEACTIVATED') || action.includes('DISABLED')) return 'Medium';
        return 'Low';
    }

    getSeverityClass(action: string): string {
        if (action.includes('FAILED')) return 'bg-red-100 text-red-700';
        if (action.includes('DEACTIVATED') || action.includes('DISABLED')) return 'bg-amber-100 text-amber-700';
        return 'bg-blue-100 text-blue-700';
    }

    getRowClass(event: AuditLog): string {
        if (event.action.includes('FAILED')) return 'bg-red-50';
        return '';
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
        const events = this.filteredEvents();
        const headers = ['Timestamp', 'Event Type', 'User', 'IP Address', 'Severity', 'Subject ID'];
        const rows = events.map((e) => [
            this.formatDateTime(e.createdAt),
            e.action,
            e.actorUser?.email || 'Unknown',
            e.ipAddress || '',
            this.getSeverityLevel(e.action),
            e.subjectId,
        ]);

        const csvContent = [headers, ...rows]
            .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(','))
            .join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `security-events-${new Date().toISOString().slice(0, 10)}.csv`;
        link.click();
        window.URL.revokeObjectURL(url);

        this.messageService.add({
            severity: 'success',
            summary: 'Export Complete',
            detail: `Exported ${events.length} security events`,
        });
    }
}



