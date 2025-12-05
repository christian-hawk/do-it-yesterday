import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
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
import { ReportsService, ShipmentReportItem, ShipmentTimelineEvent } from '@/app/core/services';
import { AuditLogService, AuditLog } from '@/app/core/services';

interface ShipmentOption {
    label: string;
    value: string;
}

@Component({
    selector: 'qc-shipment-timeline-report',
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
        <qc-header title="Shipment Timeline / Audit Report">
            <div class="flex gap-4">
                <p-button
                    label="Export CSV"
                    icon="pi pi-download"
                    severity="secondary"
                    variant="outlined"
                    (click)="exportToCsv()"
                    [disabled]="loading() || timelineEvents().length === 0"
                />
                <p-button
                    label="Refresh"
                    icon="pi pi-refresh"
                    (click)="loadTimeline()"
                    [loading]="loading()"
                    [disabled]="!selectedShipmentId()"
                />
            </div>
        </qc-header>

        <div class="p-10">
            <!-- Shipment Selector -->
            <div class="border border-neutral-150 rounded-lg overflow-hidden shadow-qc bg-white mb-6">
                <div class="p-6">
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">Select Shipment</h3>
                    <form [formGroup]="filterForm">
                        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            <div class="md:col-span-2">
                                <label class="text-xs text-gray-500 mb-1 block">Shipment</label>
                                <p-dropdown
                                    [options]="shipmentOptions()"
                                    formControlName="shipmentId"
                                    placeholder="Select a shipment to view timeline"
                                    [filter]="true"
                                    filterPlaceholder="Search shipments..."
                                    styleClass="w-full"
                                    [showClear]="true"
                                />
                            </div>
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Action Type</label>
                                <p-dropdown
                                    [options]="actionTypeOptions"
                                    formControlName="actionType"
                                    placeholder="All actions"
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
                        </div>
                    </form>
                </div>
            </div>

            <!-- Timeline Display -->
            @if (selectedShipmentId()) {
                <div class="border border-neutral-150 rounded-lg overflow-hidden shadow-qc bg-white">
                    <div class="p-6">
                        <div class="flex items-center justify-between mb-4">
                            <div>
                                <h3 class="text-lg font-semibold text-gray-800">Audit Trail</h3>
                                <p class="text-sm text-gray-500">
                                    Showing {{ filteredEvents().length }} events for shipment
                                    <span class="font-medium">{{ getSelectedShipmentRef() }}</span>
                                </p>
                            </div>
                        </div>

                        @if (loading()) {
                            <div class="flex items-center justify-center py-12">
                                <i class="pi pi-spinner pi-spin text-3xl text-gray-400"></i>
                                <span class="ml-3 text-gray-500">Loading timeline...</span>
                            </div>
                        } @else if (filteredEvents().length === 0) {
                            <div class="text-center py-12 text-gray-500">
                                <i class="pi pi-history text-4xl mb-3 block"></i>
                                <p class="text-lg font-medium">No audit events found</p>
                                <p class="text-sm mt-1">This shipment has no recorded activity yet</p>
                            </div>
                        } @else {
                            <!-- Timeline View -->
                            <div class="relative">
                                <div class="absolute left-6 top-0 bottom-0 w-0.5 bg-gray-200"></div>
                                <div class="space-y-6">
                                    @for (event of filteredEvents(); track event.id) {
                                        <div class="relative pl-14">
                                            <!-- Timeline dot -->
                                            <div
                                                class="absolute left-4 w-4 h-4 rounded-full border-2 border-white"
                                                [ngClass]="getEventDotClass(event)"
                                            ></div>

                                            <!-- Event card -->
                                            <div class="bg-gray-50 rounded-lg p-4 border border-neutral-100">
                                                <div class="flex items-start justify-between mb-2">
                                                    <div class="flex items-center gap-2">
                                                        <p-tag
                                                            [value]="getActionLabel(event.action)"
                                                            [severity]="getActionSeverity(event.action)"
                                                            styleClass="text-xs"
                                                        />
                                                        <p-tag
                                                            [value]="event.outcome"
                                                            [severity]="event.outcome === 'SUCCESS' ? 'success' : 'danger'"
                                                            styleClass="text-xs"
                                                        />
                                                    </div>
                                                    <span class="text-xs text-gray-400">
                                                        {{ formatDateTime(event.createdAt) }}
                                                    </span>
                                                </div>

                                                <div class="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm mt-3">
                                                    <div>
                                                        <span class="text-xs text-gray-500 block">Actor</span>
                                                        <span class="font-medium">
                                                            {{ event.actorUser?.email || 'System' }}
                                                        </span>
                                                        <span class="text-xs text-gray-400 block">
                                                            {{ event.actorUser?.role || event.actorType }}
                                                        </span>
                                                    </div>
                                                    <div>
                                                        <span class="text-xs text-gray-500 block">Subject</span>
                                                        <span class="font-medium">{{ event.subjectType }}</span>
                                                        <span class="text-xs text-gray-400 block font-mono">
                                                            {{ event.subjectId.slice(0, 8) }}...
                                                        </span>
                                                    </div>
                                                    @if (event.ipAddress) {
                                                        <div>
                                                            <span class="text-xs text-gray-500 block">IP Address</span>
                                                            <span class="font-mono text-xs">{{ event.ipAddress }}</span>
                                                        </div>
                                                    }
                                                @if (event.userAgent?.parsedUserAgent) {
                                                    <div>
                                                        <span class="text-xs text-gray-500 block">Device</span>
                                                        <span class="text-xs">{{ event.userAgent?.parsedUserAgent }}</span>
                                                    </div>
                                                }
                                                </div>

                                                <!-- Details Section -->
                                                @if (event.details && hasDetailContent(event.details)) {
                                                    <div class="mt-4 pt-3 border-t border-gray-200">
                                                        @if (event.details['changedFields']) {
                                                            <div class="mb-2">
                                                                <span class="text-xs text-gray-500">Changed Fields: </span>
                                                                @for (field of event.details['changedFields']; track field) {
                                                                    <span class="px-1.5 py-0.5 bg-blue-50 text-blue-700 text-xs rounded mx-0.5">
                                                                        {{ field }}
                                                                    </span>
                                                                }
                                                            </div>
                                                        }
                                                        @if (event.details['changes']) {
                                                            <div class="space-y-2">
                                                                @for (change of getChanges(event.details['changes']); track change.field) {
                                                                    <div class="bg-white rounded p-2 text-xs">
                                                                        <span class="font-medium text-gray-700">{{ change.field }}:</span>
                                                                        <div class="flex gap-4 mt-1">
                                                                            <span class="text-red-600">
                                                                                <i class="pi pi-minus-circle mr-1"></i>
                                                                                {{ formatValue(change.old) }}
                                                                            </span>
                                                                            <i class="pi pi-arrow-right text-gray-300"></i>
                                                                            <span class="text-green-600">
                                                                                <i class="pi pi-plus-circle mr-1"></i>
                                                                                {{ formatValue(change.new) }}
                                                                            </span>
                                                                        </div>
                                                                    </div>
                                                                }
                                                            </div>
                                                        }
                                                    </div>
                                                }
                                            </div>
                                        </div>
                                    }
                                </div>
                            </div>
                        }
                    </div>
                </div>
            } @else {
                <!-- No shipment selected -->
                <div class="border border-neutral-150 rounded-lg overflow-hidden shadow-qc bg-white">
                    <div class="p-12 text-center">
                        <i class="pi pi-history text-5xl text-gray-300 mb-4 block"></i>
                        <h3 class="text-xl font-semibold text-gray-700 mb-2">Select a Shipment</h3>
                        <p class="text-gray-500">Choose a shipment from the dropdown above to view its complete audit trail</p>
                    </div>
                </div>
            }
        </div>

        <p-toast position="bottom-right" />
    `,
})
export class ShipmentTimelineReportComponent implements OnInit {
    private reportsService = inject(ReportsService);
    private auditLogService = inject(AuditLogService);
    private messageService = inject(MessageService);
    private fb = inject(FormBuilder);
    private route = inject(ActivatedRoute);

    shipments = signal<ShipmentReportItem[]>([]);
    shipmentOptions = signal<ShipmentOption[]>([]);
    timelineEvents = signal<AuditLog[]>([]);
    filteredEvents = signal<AuditLog[]>([]);
    selectedShipmentId = signal<string | null>(null);
    loading = signal(false);
    filterForm: FormGroup;

    actionTypeOptions = [
        { label: 'Created', value: 'CREATED' },
        { label: 'Updated', value: 'UPDATED' },
        { label: 'Deleted', value: 'DELETED' },
        { label: 'Document Upload', value: 'DOCUMENT' },
        { label: 'Status Change', value: 'STATUS' },
    ];

    outcomeOptions = [
        { label: 'Success', value: 'SUCCESS' },
        { label: 'Failure', value: 'FAILURE' },
    ];

    constructor() {
        this.filterForm = this.fb.group({
            shipmentId: [null],
            actionType: [null],
            outcome: [null],
        });

        this.filterForm.get('shipmentId')?.valueChanges.subscribe((shipmentId) => {
            this.selectedShipmentId.set(shipmentId);
            if (shipmentId) {
                this.loadTimeline();
            } else {
                this.timelineEvents.set([]);
                this.filteredEvents.set([]);
            }
        });

        this.filterForm.valueChanges.subscribe(() => {
            this.applyFilters();
        });
    }

    ngOnInit(): void {
        this.loadShipments();
        
        // Check for pre-selected shipment from query params
        const shipmentId = this.route.snapshot.queryParamMap.get('shipmentId');
        if (shipmentId) {
            this.filterForm.patchValue({ shipmentId });
        }
    }

    loadShipments(): void {
        this.reportsService.getShipmentStatusDashboard().subscribe({
            next: (data) => {
                this.shipments.set(data);
                this.shipmentOptions.set(
                    data.map((s) => ({
                        label: `${s.shipmentRef || s.id.slice(0, 8)} - ${s.customerName || 'Unknown'}`,
                        value: s.id,
                    })),
                );
            },
            error: (error: unknown) => {
                console.error('Error loading shipments:', error);
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to load shipments',
                });
            },
        });
    }

    loadTimeline(): void {
        const shipmentId = this.selectedShipmentId();
        if (!shipmentId) return;

        this.loading.set(true);
        this.auditLogService.getAuditLogsBySubject('shipment', shipmentId, 100, 0).subscribe({
            next: (logs: AuditLog[]) => {
                this.timelineEvents.set(logs);
                this.applyFilters();
                this.loading.set(false);
            },
            error: (error: unknown) => {
                console.error('Error loading timeline:', error);
                let errorMessage = 'Failed to load timeline';
                if (error instanceof HttpErrorResponse) {
                    errorMessage = error.error?.message || error.message || errorMessage;
                }
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: errorMessage,
                });
                this.loading.set(false);
            },
        });
    }

    applyFilters(): void {
        const { actionType, outcome } = this.filterForm.value;
        let filtered = [...this.timelineEvents()];

        if (actionType) {
            filtered = filtered.filter((e) => e.action.includes(actionType));
        }

        if (outcome) {
            filtered = filtered.filter((e) => e.outcome === outcome);
        }

        this.filteredEvents.set(filtered);
    }

    getSelectedShipmentRef(): string {
        const shipmentId = this.selectedShipmentId();
        if (!shipmentId) return '';
        const shipment = this.shipments().find((s) => s.id === shipmentId);
        return shipment?.shipmentRef || shipmentId.slice(0, 8);
    }

    getEventDotClass(event: AuditLog): string {
        if (event.outcome !== 'SUCCESS') {
            return 'bg-red-500';
        }
        if (event.action.includes('CREATED')) {
            return 'bg-emerald-500';
        }
        if (event.action.includes('DELETED')) {
            return 'bg-red-500';
        }
        return 'bg-blue-500';
    }

    getActionLabel(action: string): string {
        // Convert enum-style action to readable label
        return action
            .replace(/_/g, ' ')
            .toLowerCase()
            .replace(/\b\w/g, (c) => c.toUpperCase());
    }

    getActionSeverity(action: string): 'success' | 'info' | 'warning' | 'danger' | 'secondary' {
        if (action.includes('CREATED')) return 'success';
        if (action.includes('DELETED')) return 'danger';
        if (action.includes('FAILED')) return 'danger';
        if (action.includes('UPDATED')) return 'info';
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

    hasDetailContent(details: Record<string, any>): boolean {
        return !!(details['changedFields'] || details['changes'] || Object.keys(details).length > 0);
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

    exportToCsv(): void {
        const events = this.filteredEvents();
        const headers = ['Timestamp', 'Action', 'Outcome', 'Actor', 'Role', 'Subject Type', 'Subject ID', 'IP Address'];
        const rows = events.map((e) => [
            this.formatDateTime(e.createdAt),
            e.action,
            e.outcome,
            e.actorUser?.email || 'System',
            e.actorUser?.role || e.actorType,
            e.subjectType,
            e.subjectId,
            e.ipAddress || '',
        ]);

        const csvContent = [headers, ...rows]
            .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
            .join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `shipment-timeline-${this.getSelectedShipmentRef()}-${new Date().toISOString().slice(0, 10)}.csv`;
        link.click();
        window.URL.revokeObjectURL(url);

        this.messageService.add({
            severity: 'success',
            summary: 'Export Complete',
            detail: `Exported ${events.length} events to CSV`,
        });
    }
}

