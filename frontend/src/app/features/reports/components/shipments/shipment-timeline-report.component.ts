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
import { AccordionModule } from 'primeng/accordion';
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
        AccordionModule,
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
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Shipment</label>
                                <p-dropdown
                                    [options]="shipmentOptions()"
                                    formControlName="shipmentId"
                                    placeholder="Select a shipment to view timeline"
                                    [filter]="true"
                                    filterPlaceholder="Search shipments..."
                                    styleClass="w-full"
                                    [showClear]="true"
                                    appendTo="body"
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
                                    appendTo="body"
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
                        <div class="flex items-center justify-between mb-6">
                            <div>
                                <h3 class="text-lg font-semibold text-gray-800">Audit Trail</h3>
                                <p class="text-sm text-gray-500">
                                    Showing {{ filteredEvents().length }} of {{ timelineEvents().length }} events for shipment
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
                            <!-- Summary Statistics -->
                            <div class="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6">
                                <div class="bg-blue-50 rounded-lg p-4 border border-blue-100">
                                    <div class="flex items-center gap-2 mb-1">
                                        <i class="pi pi-list text-blue-600"></i>
                                        <span class="text-xs text-blue-600 font-medium">Total Events</span>
                                    </div>
                                    <p class="text-2xl font-bold text-blue-700">{{ filteredEvents().length }}</p>
                                </div>
                                <div class="bg-green-50 rounded-lg p-4 border border-green-100">
                                    <div class="flex items-center gap-2 mb-1">
                                        <i class="pi pi-check-circle text-green-600"></i>
                                        <span class="text-xs text-green-600 font-medium">Successful</span>
                                    </div>
                                    <p class="text-2xl font-bold text-green-700">{{ getSuccessfulCount() }}</p>
                                </div>
                                <div class="bg-red-50 rounded-lg p-4 border border-red-100">
                                    <div class="flex items-center gap-2 mb-1">
                                        <i class="pi pi-times-circle text-red-600"></i>
                                        <span class="text-xs text-red-600 font-medium">Failed</span>
                                    </div>
                                    <p class="text-2xl font-bold text-red-700">{{ getFailedCount() }}</p>
                                </div>
                            </div>

                            <!-- Timeline View -->
                            <div class="relative">
                                <div class="absolute left-6 top-0 bottom-0 w-0.5 bg-gray-200"></div>
                                <div class="space-y-6">
                                    @for (event of filteredEvents(); track event.id) {
                                        <div class="relative pl-14">
                                            <!-- Timeline dot -->
                                            <div
                                                class="absolute left-4 w-4 h-4 rounded-full border-2 border-white shadow-sm z-10"
                                                [ngClass]="getEventDotClass(event)"
                                                [pTooltip]="formatDateTime(event.createdAt)"
                                                tooltipPosition="right"
                                            ></div>

                                            <!-- Event card -->
                                            <div class="bg-white rounded-lg border border-neutral-200 shadow-sm hover:shadow-md transition-shadow">
                                                <!-- Header Section -->
                                                <div class="p-5 border-b border-neutral-100">
                                                    <div class="flex items-start justify-between gap-4">
                                                        <div class="flex-1">
                                                            <div class="flex items-center gap-2 mb-2 flex-wrap">
                                                                <p-tag
                                                                    [value]="getActionLabel(event.action)"
                                                                    [severity]="getActionSeverity(event.action)"
                                                                    styleClass="text-xs font-semibold"
                                                                />
                                                                <p-tag
                                                                    [value]="event.outcome"
                                                                    [severity]="event.outcome === 'SUCCESS' ? 'success' : 'danger'"
                                                                    styleClass="text-xs"
                                                                />
                                                                @if (getEventType(event.details); as eventType) {
                                                                    <p-tag
                                                                        [value]="eventType"
                                                                        severity="info"
                                                                        styleClass="text-xs"
                                                                    />
                                                                }
                                                            </div>
                                                            <h4 class="text-sm font-semibold text-gray-800 mb-1">
                                                                {{ getActionDescription(event) }}
                                                            </h4>
                                                            <div class="flex items-center gap-4 text-xs text-gray-500">
                                                                <span class="flex items-center gap-1">
                                                                    <i class="pi pi-clock"></i>
                                                                    {{ formatRelativeTime(event.createdAt) }}
                                                                </span>
                                                                <span class="flex items-center gap-1">
                                                                    <i class="pi pi-calendar"></i>
                                                                    {{ formatDateTime(event.createdAt) }}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>

                                                <!-- Main Content Section -->
                                                <div class="p-5">
                                                    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
                                                        <!-- Actor Information -->
                                                        <div class="bg-gray-50 rounded-lg p-3">
                                                            <div class="flex items-center gap-2 mb-2">
                                                                <i class="pi pi-user text-gray-500 text-sm"></i>
                                                                <span class="text-xs font-semibold text-gray-700 uppercase">Actor</span>
                                                            </div>
                                                            <p class="text-sm font-medium text-gray-900 mb-1">
                                                                {{ getActorName(event) }}
                                                            </p>
                                                            <p class="text-xs text-gray-600">{{ event.actorUser?.email || 'N/A' }}</p>
                                                            <p class="text-xs text-gray-500 mt-1">
                                                                <span class="font-medium">{{ event.actorUser?.role || event.actorType }}</span>
                                                                @if (event.actorUser && event.actorUser.status) {
                                                                    <span class="ml-2">• {{ event.actorUser.status }}</span>
                                                                }
                                                            </p>
                                                        </div>

                                                        <!-- Subject Information -->
                                                        <div class="bg-gray-50 rounded-lg p-3">
                                                            <div class="flex items-center gap-2 mb-2">
                                                                <i class="pi pi-tag text-gray-500 text-sm"></i>
                                                                <span class="text-xs font-semibold text-gray-700 uppercase">Subject</span>
                                                            </div>
                                                            <p class="text-sm font-medium text-gray-900 mb-1 capitalize">{{ event.subjectType }}</p>
                                                            <p class="text-xs text-gray-600 font-mono" [pTooltip]="event.subjectId" tooltipPosition="top">
                                                                {{ event.subjectId }}
                                                            </p>
                                                        </div>

                                                        <!-- Network Information -->
                                                        <div class="bg-gray-50 rounded-lg p-3">
                                                            <div class="flex items-center gap-2 mb-2">
                                                                <i class="pi pi-globe text-gray-500 text-sm"></i>
                                                                <span class="text-xs font-semibold text-gray-700 uppercase">Network</span>
                                                            </div>
                                                            @if (event.ipAddress) {
                                                                <p class="text-sm font-medium text-gray-900 mb-1 font-mono">{{ event.ipAddress }}</p>
                                                            } @else {
                                                                <p class="text-sm text-gray-400 italic">Not available</p>
                                                            }
                                                            @if (event.requestId) {
                                                                <p class="text-xs text-gray-500 mt-1">
                                                                    <span class="font-medium">Request ID:</span>
                                                                    <span class="font-mono ml-1">{{ event.requestId }}</span>
                                                                </p>
                                                            }
                                                            @if (event.correlationId) {
                                                                <p class="text-xs text-gray-500 mt-1">
                                                                    <span class="font-medium">Correlation ID:</span>
                                                                    <span class="font-mono ml-1">{{ event.correlationId }}</span>
                                                                </p>
                                                            }
                                                        </div>
                                                    </div>

                                                    <!-- User Agent Information -->
                                                    @if (event.userAgent) {
                                                        <div class="bg-blue-50 rounded-lg p-3 mb-4 border border-blue-100">
                                                            <div class="flex items-center gap-2 mb-2">
                                                                <i class="pi pi-desktop text-blue-600 text-sm"></i>
                                                                <span class="text-xs font-semibold text-blue-700 uppercase">Device & Browser</span>
                                                            </div>
                                                            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                                @if (event.userAgent.parsedUserAgent) {
                                                                    <div>
                                                                        <p class="text-xs text-blue-600 mb-1">User Agent</p>
                                                                        <p class="text-sm font-medium text-blue-900">{{ event.userAgent.parsedUserAgent }}</p>
                                                                    </div>
                                                                }
                                                                @if (event.userAgent.browser) {
                                                                    <div>
                                                                        <p class="text-xs text-blue-600 mb-1">Browser</p>
                                                                        <p class="text-sm font-medium text-blue-900">{{ event.userAgent.browser }}</p>
                                                                    </div>
                                                                }
                                                                @if (event.userAgent.os) {
                                                                    <div>
                                                                        <p class="text-xs text-blue-600 mb-1">Operating System</p>
                                                                        <p class="text-sm font-medium text-blue-900">{{ event.userAgent.os }}</p>
                                                                    </div>
                                                                }
                                                                @if (event.userAgent.deviceType) {
                                                                    <div>
                                                                        <p class="text-xs text-blue-600 mb-1">Device Type</p>
                                                                        <p class="text-sm font-medium text-blue-900 capitalize">{{ event.userAgent.deviceType }}</p>
                                                                    </div>
                                                                }
                                                                @if (event.userAgent.fullUserAgent) {
                                                                    <div class="md:col-span-2">
                                                                        <p class="text-xs text-blue-600 mb-1">Full User Agent String</p>
                                                                        <p class="text-xs text-blue-800 font-mono break-all bg-blue-100 p-2 rounded">
                                                                            {{ event.userAgent.fullUserAgent }}
                                                                        </p>
                                                                    </div>
                                                                }
                                                            </div>
                                                        </div>
                                                    }

                                                    <!-- Event Details / Payload -->
                                                    @if (event.details && hasDetailContent(event.details)) {
                                                        <div class="border-t border-gray-200 pt-4">
                                                            <h5 class="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                                                                <i class="pi pi-info-circle text-gray-500"></i>
                                                                Event Details
                                                            </h5>
                                                            
                                                            <!-- Payload Information (e.g., SHIPMENT_CREATED) -->
                                                            @if (event.details['event'] || event.details['payload']) {
                                                                <div class="bg-green-50 rounded-lg p-4 mb-3 border border-green-100">
                                                                    @if (event.details['event']) {
                                                                        <div class="mb-3">
                                                                            <p class="text-xs font-semibold text-green-700 mb-1">Event Type</p>
                                                                            <p class="text-sm font-medium text-green-900">{{ formatEventType(event.details['event']) }}</p>
                                                                        </div>
                                                                    }
                                                                    @if (event.details['payload'] && event.details['payload']['shipmentRef']) {
                                                                        <div class="space-y-2">
                                                                            <p class="text-xs font-semibold text-green-700 mb-2">Payload Information</p>
                                                                            <div class="flex items-center gap-2">
                                                                                <span class="text-xs text-green-600">Shipment Ref:</span>
                                                                                <span class="text-sm font-medium text-green-900">{{ event.details['payload']['shipmentRef'] }}</span>
                                                                            </div>
                                                                        </div>
                                                                    }
                                                                </div>
                                                            }

                                                            <!-- Changed Fields -->
                                                            @if (event.details['changedFields']) {
                                                                <div class="mb-3">
                                                                    <p class="text-xs font-semibold text-gray-700 mb-2">Changed Fields</p>
                                                                    <div class="flex flex-wrap gap-2">
                                                                        @for (field of event.details['changedFields']; track field) {
                                                                            <span class="px-2 py-1 bg-blue-50 text-blue-700 text-xs rounded border border-blue-200 font-medium">
                                                                                {{ field }}
                                                                            </span>
                                                                        }
                                                                    </div>
                                                                </div>
                                                            }

                                                            <!-- Field Changes (Before/After) -->
                                                            @if (event.details['changes']) {
                                                                <div class="space-y-3">
                                                                    <p class="text-xs font-semibold text-gray-700 mb-2">Field Changes</p>
                                                                    @for (change of getChanges(event.details['changes']); track change.field) {
                                                                        <div class="bg-white rounded-lg border border-gray-200 p-3">
                                                                            <p class="text-xs font-semibold text-gray-700 mb-2 capitalize">{{ change.field }}</p>
                                                                            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                                                <div class="bg-red-50 rounded p-2 border border-red-200">
                                                                                    <p class="text-xs text-red-600 font-medium mb-1 flex items-center gap-1">
                                                                                        <i class="pi pi-minus-circle"></i>
                                                                                        Previous Value
                                                                                    </p>
                                                                                    <p class="text-sm text-red-900 break-words">{{ formatValue(change.old) }}</p>
                                                                                </div>
                                                                                <div class="bg-green-50 rounded p-2 border border-green-200">
                                                                                    <p class="text-xs text-green-600 font-medium mb-1 flex items-center gap-1">
                                                                                        <i class="pi pi-plus-circle"></i>
                                                                                        New Value
                                                                                    </p>
                                                                                    <p class="text-sm text-green-900 break-words">{{ formatValue(change.new) }}</p>
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                    }
                                                                </div>
                                                            }

                                                            <!-- Raw Details (for any other data) -->
                                                            @if (hasRawDetails(event.details)) {
                                                                <div class="mt-3">
                                                                    <details class="bg-gray-50 rounded-lg p-3 border border-gray-200">
                                                                        <summary class="text-xs font-semibold text-gray-700 cursor-pointer hover:text-gray-900">
                                                                            <i class="pi pi-code mr-1"></i>
                                                                            View Raw Details (JSON)
                                                                        </summary>
                                                                        <pre class="mt-2 text-xs text-gray-600 font-mono bg-white p-3 rounded border border-gray-200 overflow-x-auto">{{ formatJson(event.details) }}</pre>
                                                                    </details>
                                                                </div>
                                                            }
                                                        </div>
                                                    }
                                                </div>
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

    outcomeOptions = [
        { label: 'Success', value: 'SUCCESS' },
        { label: 'Failure', value: 'FAILURE' },
    ];

    constructor() {
        this.filterForm = this.fb.group({
            shipmentId: [null],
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
        const { outcome } = this.filterForm.value;
        let filtered = [...this.timelineEvents()];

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
        if (typeof value === 'object') {
            return JSON.stringify(value, null, 2);
        }
        return String(value);
    }

    getSuccessfulCount(): number {
        return this.filteredEvents().filter((e) => e.outcome === 'SUCCESS').length;
    }

    getFailedCount(): number {
        return this.filteredEvents().filter((e) => e.outcome === 'FAILURE').length;
    }

    getUniqueUsersCount(): number {
        // Count unique user IDs (excluding system actions where actorUserId is null)
        const actorIds = new Set(
            this.filteredEvents()
                .map((e) => e.actorUser?.id || e.actorUserId)
                .filter(Boolean),
        );
        return actorIds.size;
    }

    getSystemActionsCount(): number {
        // Count events where there's no user actor (system-generated actions)
        return this.filteredEvents().filter(
            (e) => !e.actorUser?.id && !e.actorUserId,
        ).length;
    }

    getActorName(event: AuditLog): string {
        if (event.actorUser) {
            const firstName = event.actorUser.firstName || '';
            const lastName = event.actorUser.lastName || '';
            if (firstName || lastName) {
                return `${firstName} ${lastName}`.trim();
            }
            return event.actorUser.email || 'Unknown User';
        }
        return 'System';
    }

    getActionDescription(event: AuditLog): string {
        const action = this.getActionLabel(event.action);
        const eventType = this.getEventType(event.details);
        if (eventType) {
            return `${action} - ${this.formatEventType(eventType)}`;
        }
        return action;
    }

    getEventType(details: Record<string, any> | null): string | null {
        if (!details) return null;
        return details['event'] || null;
    }

    formatEventType(eventType: string): string {
        return eventType
            .replace(/_/g, ' ')
            .toLowerCase()
            .replace(/\b\w/g, (c) => c.toUpperCase());
    }

    formatRelativeTime(date: string | Date): string {
        if (!date) return '—';
        const now = new Date();
        const eventDate = new Date(date);
        const diffMs = now.getTime() - eventDate.getTime();
        const diffSecs = Math.floor(diffMs / 1000);
        const diffMins = Math.floor(diffSecs / 60);
        const diffHours = Math.floor(diffMins / 60);
        const diffDays = Math.floor(diffHours / 24);

        if (diffSecs < 60) return 'Just now';
        if (diffMins < 60) return `${diffMins} minute${diffMins > 1 ? 's' : ''} ago`;
        if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
        if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
        return this.formatDateTime(date);
    }

    hasRawDetails(details: Record<string, any>): boolean {
        if (!details) return false;
        // Check if there are keys other than the ones we already display
        const knownKeys = ['event', 'payload', 'changedFields', 'changes'];
        return Object.keys(details).some((key) => !knownKeys.includes(key));
    }

    formatJson(obj: any): string {
        return JSON.stringify(obj, null, 2);
    }

    exportToCsv(): void {
        const events = this.filteredEvents();
        const headers = [
            'Timestamp',
            'Action',
            'Event Type',
            'Outcome',
            'Actor Name',
            'Actor Email',
            'Actor Role',
            'Subject Type',
            'Subject ID',
            'IP Address',
            'Browser',
            'OS',
            'Device Type',
            'Request ID',
            'Correlation ID',
            'Details',
        ];
        const rows = events.map((e) => [
            this.formatDateTime(e.createdAt),
            e.action,
            this.getEventType(e.details) || '',
            e.outcome,
            this.getActorName(e),
            e.actorUser?.email || 'System',
            e.actorUser?.role || e.actorType,
            e.subjectType,
            e.subjectId,
            e.ipAddress || '',
            e.userAgent?.browser || '',
            e.userAgent?.os || '',
            e.userAgent?.deviceType || '',
            e.requestId || '',
            e.correlationId || '',
            e.details ? JSON.stringify(e.details) : '',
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

