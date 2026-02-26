import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute, RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ToastModule } from 'primeng/toast';
import { CardModule } from 'primeng/card';
import { TagModule } from 'primeng/tag';
import { HeaderComponent } from '@/app/shared/components';
import { AuditLogService, AuditLog } from '@/app/core/services';

@Component({
    selector: 'qc-audit-log-detail',
    standalone: true,
    imports: [
        CommonModule,
        ButtonModule,
        ToastModule,
        CardModule,
        TagModule,
        RouterLink,
        HeaderComponent,
    ],
    providers: [MessageService],
    template: `
        <qc-header [title]="'Audit Log - ' + (yearlyTestYear() || 'Loading...')">
            <div class="flex gap-4">
                <p-button
                    label="Back to Schedule"
                    severity="secondary"
                    variant="outlined"
                    icon="pi pi-arrow-left"
                    [routerLink]="['/stability/confirmatory-testing', scheduleId()]"
                />
                <p-button
                    label="Refresh"
                    icon="pi pi-refresh"
                    severity="secondary"
                    variant="outlined"
                    (click)="loadAuditLogs()"
                    [loading]="loading()"
                />
            </div>
        </qc-header>

        <div class="p-10">
            <div *ngIf="loading()" class="flex justify-center items-center py-20">
                <div class="text-center">
                    <i class="pi pi-spin pi-spinner text-5xl text-blue-500 mb-4"></i>
                    <p class="text-gray-600">Loading audit logs...</p>
                </div>
            </div>

            <div *ngIf="!loading() && error()" class="border-1 border-red-200 rounded-lg overflow-hidden shadow-qc bg-red-50 p-6">
                <div class="text-center text-red-600">
                    <i class="pi pi-exclamation-triangle text-4xl mb-3 block"></i>
                    <p class="text-lg">{{ error() }}</p>
                </div>
            </div>

            <div *ngIf="!loading() && !error()" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc bg-white">
                <div class="p-6">
                    <div class="flex items-center justify-between mb-6">
                        <div>
                            <h3 class="text-lg font-semibold text-gray-800">Audit Trail</h3>
                            <p class="text-sm text-gray-500 mt-1">Complete history of changes for this yearly test record</p>
                        </div>
                        <div *ngIf="auditLogs().length > 0" class="text-sm text-gray-500">
                            {{ auditLogs().length }} {{ auditLogs().length === 1 ? 'entry' : 'entries' }}
                        </div>
                    </div>

                    <div *ngIf="auditLogs().length === 0" class="text-center py-12 text-gray-500">
                        <i class="pi pi-info-circle text-5xl mb-4 block"></i>
                        <p class="text-lg">No audit logs found for this record</p>
                        <p class="text-sm mt-2">Changes will appear here once recorded</p>
                    </div>

                    <div *ngIf="auditLogs().length > 0" class="space-y-4">
                        <div
                            *ngFor="let log of auditLogs(); let first = first"
                            class="border-l-4 bg-gray-50 p-5 rounded shadow-sm transition-all hover:shadow-md"
                            [class.border-blue-500]="log.action.includes('CREATED')"
                            [class.border-green-500]="log.action.includes('UPDATED')"
                            [class.border-red-500]="log.action.includes('DELETED')"
                        >
                            <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                                <div>
                                    <span class="text-xs text-gray-500 block mb-1">Action</span>
                                    <p class="text-sm font-semibold text-gray-800">{{ getActionLabel(log.action) }}</p>
                                </div>
                                <div>
                                    <span class="text-xs text-gray-500 block mb-1">Date & Time</span>
                                    <p class="text-sm text-gray-700">{{ formatDateTime(log.createdAt) }}</p>
                                </div>
                                <div>
                                    <span class="text-xs text-gray-500 block mb-1">Changed By</span>
                                    <p class="text-sm text-gray-700">
                                        {{ log.actorUser?.email || 'System' }}
                                    </p>
                                    <p class="text-xs text-gray-500 mt-1">
                                        {{ log.actorUser?.role || '-' }}
                                    </p>
                                </div>
                                <div>
                                    <span class="text-xs text-gray-500 block mb-1">Outcome</span>
                                    <p-tag
                                        [value]="log.outcome"
                                        [severity]="log.outcome === 'SUCCESS' ? 'success' : 'danger'"
                                        styleClass="text-xs"
                                    ></p-tag>
                                </div>
                            </div>

                            <div *ngIf="log.details" class="mt-4 pt-4 border-t border-gray-300">
                                <div *ngIf="log.details.changedFields && log.details.changedFields.length > 0" class="mb-3">
                                    <span class="text-xs text-gray-500 font-medium">Changed Fields: </span>
                                    <span
                                        *ngFor="let field of log.details.changedFields; let last = last"
                                        class="text-xs font-semibold text-blue-600 bg-blue-50 px-2 py-1 rounded"
                                    >
                                        {{ field }}<span *ngIf="!last" class="text-gray-400">, </span>
                                    </span>
                                </div>

                                <div *ngIf="log.details.changes" class="space-y-2">
                                    <div
                                        *ngFor="let change of getChangeEntries(log.details.changes)"
                                        class="p-3 bg-white rounded border border-gray-200"
                                    >
                                        <span class="font-semibold text-gray-700 block mb-2">{{ formatFieldName(change.field) }}</span>
                                        <div class="grid grid-cols-2 gap-4">
                                            <div>
                                                <span class="text-xs text-gray-500">Previous Value</span>
                                                <p class="text-sm text-red-700 font-medium mt-1">
                                                    {{ formatValue(change.old) }}
                                                </p>
                                            </div>
                                            <div>
                                                <span class="text-xs text-gray-500">New Value</span>
                                                <p class="text-sm text-green-700 font-medium mt-1">
                                                    {{ formatValue(change.new) }}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div *ngIf="!log.details.changes && !log.details.changedFields" class="text-xs text-gray-700 bg-white p-3 rounded border border-gray-200">
                                    <span class="font-medium block mb-2">Details:</span>
                                    <pre class="whitespace-pre-wrap font-mono text-xs">{{ formatDetails(log.details) }}</pre>
                                </div>
                            </div>

                            <div *ngIf="log.ipAddress || log.userAgent" class="mt-4 pt-4 border-t border-gray-200">
                                <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                                    <div *ngIf="log.ipAddress">
                                        <span class="text-gray-500">IP Address: </span>
                                        <span class="text-gray-700 font-mono">{{ log.ipAddress }}</span>
                                    </div>
                                    <div *ngIf="log.userAgent?.parsedUserAgent">
                                        <span class="text-gray-500">Device: </span>
                                        <span class="text-gray-700">{{ log.userAgent?.parsedUserAgent }}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <p-toast position="bottom-right" />
    `,
})
export class AuditLogDetailComponent implements OnInit {
    private auditLogService = inject(AuditLogService);
    private route = inject(ActivatedRoute);
    private router = inject(Router);
    private messageService = inject(MessageService);

    scheduleId = signal<string>('');
    yearlyTestId = signal<string>('');
    yearlyTestYear = signal<number | null>(null);
    auditLogs = signal<AuditLog[]>([]);
    loading = signal(false);
    error = signal<string | null>(null);

    ngOnInit(): void {
        this.scheduleId.set(this.route.snapshot.paramMap.get('scheduleId') || '');
        this.yearlyTestId.set(this.route.snapshot.paramMap.get('yearlyTestId') || '');
        
        // Get year from query params
        const year = this.route.snapshot.queryParamMap.get('year');
        if (year) {
            this.yearlyTestYear.set(parseInt(year, 10));
        }

        if (!this.scheduleId() || !this.yearlyTestId()) {
            this.error.set('Invalid schedule or test record ID');
            return;
        }

        this.loadAuditLogs();
    }

    loadAuditLogs(): void {
        this.loading.set(true);
        this.error.set(null);

        this.auditLogService.getAuditLogsBySubject(
            'yearly_test_record',
            this.yearlyTestId(),
            50,
            0
        ).subscribe({
            next: (logs: AuditLog[]) => {
                this.auditLogs.set(logs);
                this.loading.set(false);
            },
            error: (err: any) => {
                console.error('Error loading audit logs:', err);
                this.error.set(err?.message || 'Failed to load audit logs');
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to load audit logs',
                });
                this.loading.set(false);
            },
        });
    }

    getActionLabel(action: string): string {
        const actionMap: Record<string, string> = {
            CONFIRMATORY_TESTING_YEARLY_TEST_CREATED: 'Created',
            CONFIRMATORY_TESTING_YEARLY_TEST_UPDATED: 'Updated',
            CONFIRMATORY_TESTING_YEARLY_TEST_DELETED: 'Deleted',
        };
        return actionMap[action] || action.replace(/_/g, ' ');
    }

    formatDateTime(date: string | Date): string {
        if (!date) return '-';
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

    formatFieldName(field: string): string {
        return field
            .replace(/([A-Z])/g, ' $1')
            .replace(/^./, str => str.toUpperCase())
            .trim();
    }

    formatValue(value: any): string {
        if (value === null || value === undefined) {
            return 'N/A';
        }
        if (typeof value === 'string' && value.match(/^\d{4}-\d{2}-\d{2}T/)) {
            return this.formatDateTime(value);
        }
        return String(value);
    }

    getChangeEntries(changes: any): Array<{ field: string; old: any; new: any }> {
        if (!changes) return [];
        return Object.entries(changes).map(([field, change]: [string, any]) => ({
            field,
            old: change.old,
            new: change.new,
        }));
    }

    formatDetails(details: any): string {
        if (!details) return '';
        try {
            return JSON.stringify(details, null, 2);
        } catch {
            return String(details);
        }
    }
}

