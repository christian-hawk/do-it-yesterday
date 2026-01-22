import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { ToastModule } from 'primeng/toast';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { DialogModule } from 'primeng/dialog';
import { CardModule } from 'primeng/card';
import { ChartModule } from 'primeng/chart';
import { HeaderComponent } from '@/app/shared/components';
import { ReportsService, ShipmentReportItem, DispositionRecord } from '@/app/core/services';

interface ShipmentWithDisposition extends ShipmentReportItem {
    disposition?: DispositionRecord | null;
    loadingDisposition?: boolean;
}

@Component({
    selector: 'qc-disposition-report',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        ButtonModule,
        TableModule,
        InputTextModule,
        ToastModule,
        TagModule,
        TooltipModule,
        DialogModule,
        CardModule,
        ChartModule,
        RouterLink,
        HeaderComponent,
    ],
    providers: [MessageService],
    template: `
        <qc-header title="Disposition Records Report">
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
            <!-- Summary Cards -->
            <div class="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <p class="text-sm text-gray-500 mb-1">Total Shipments</p>
                    <p class="text-2xl font-bold text-gray-800">{{ filteredShipments().length }}</p>
                </div>
                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <p class="text-sm text-gray-500 mb-1">With Disposition</p>
                    <p class="text-2xl font-bold text-emerald-600">{{ dispositionCount() }}</p>
                </div>
                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <p class="text-sm text-gray-500 mb-1">Released</p>
                    <p class="text-2xl font-bold text-blue-600">{{ releasedCount() }}</p>
                </div>
                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <p class="text-sm text-gray-500 mb-1">Rejected/Quarantine</p>
                    <p class="text-2xl font-bold text-red-600">{{ rejectedCount() }}</p>
                </div>
            </div>

            <!-- Charts Section -->
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">Disposition Status Distribution</h3>
                    <div style="height: 280px">
                        <p-chart type="pie" [data]="dispositionStatusChart()" [options]="pieChartOptions" />
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">Testing Requirements</h3>
                    <div style="height: 280px">
                        <p-chart type="bar" [data]="testingRequirementsChart()" [options]="barChartOptions" />
                    </div>
                </div>
            </div>

            <!-- Filters -->
            <div class="border border-neutral-150 rounded-lg overflow-hidden shadow-qc bg-white mb-6">
                <div class="p-6">
                    <form [formGroup]="filterForm">
                        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Search</label>
                                <input
                                    type="text"
                                    pInputText
                                    placeholder="Search by shipment ref or customer..."
                                    class="w-full"
                                    formControlName="searchTerm"
                                />
                            </div>
                            <div class="flex items-end">
                                <p-button
                                    label="Clear Filters"
                                    severity="secondary"
                                    variant="text"
                                    size="small"
                                    (click)="clearFilters()"
                                />
                            </div>
                        </div>
                    </form>
                </div>
            </div>

            <!-- Main Table -->
            <div class="border border-neutral-150 rounded-lg overflow-hidden shadow-qc bg-white">
                <div class="p-6">
                    <p-table
                        [value]="filteredShipments()"
                        [paginator]="true"
                        [rows]="10"
                        [rowsPerPageOptions]="[10, 25, 50]"
                        [showCurrentPageReport]="true"
                        currentPageReportTemplate="Showing {first} to {last} of {totalRecords} shipments"
                        styleClass="p-datatable-sm"
                        responsiveLayout="scroll"
                        [loading]="loading()"
                        dataKey="id"
                        [expandedRowKeys]="expandedRows"
                    >
                        <ng-template pTemplate="header">
                            <tr>
                                <th style="width: 50px"></th>
                                <th pSortableColumn="shipmentRef" style="width: 150px">
                                    Shipment <p-sortIcon field="shipmentRef" />
                                </th>
                                <th pSortableColumn="customerName">Customer <p-sortIcon field="customerName" /></th>
                                <th pSortableColumn="productNameAndSize">Product <p-sortIcon field="productNameAndSize" /></th>
                                <th style="width: 120px">Status</th>
                                <th style="width: 80px">Actions</th>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="body" let-shipment let-expanded="expanded">
                            <tr>
                                <td>
                                    <p-button
                                        type="button"
                                        pRipple
                                        [pRowToggler]="shipment"
                                        [icon]="expanded ? 'pi pi-chevron-down' : 'pi pi-chevron-right'"
                                        variant="text"
                                        severity="secondary"
                                        size="small"
                                        (click)="loadDisposition(shipment)"
                                    />
                                </td>
                                <td>
                                    <a
                                        [routerLink]="['/release', shipment.id]"
                                        class="text-lime-600 hover:underline font-medium"
                                    >
                                        {{ shipment.shipmentRef || shipment.id.slice(0, 8) }}
                                    </a>
                                </td>
                                <td>{{ shipment.customerName || '—' }}</td>
                                <td>{{ shipment.productNameAndSize || '—' }}</td>
                                <td>
                                    <p-tag
                                        [value]="shipment.projectStatus || 'Draft'"
                                        [severity]="getStatusSeverity(shipment.projectStatus)"
                                    />
                                </td>
                                <td>
                                    <div class="flex gap-1">
                                        <p-button
                                            icon="pi pi-eye"
                                            variant="text"
                                            severity="secondary"
                                            size="small"
                                            (click)="viewDispositionDetails(shipment)"
                                            [pTooltip]="'View full details'"
                                        />
                                        <p-button
                                            icon="pi pi-history"
                                            variant="text"
                                            severity="secondary"
                                            size="small"
                                            [routerLink]="['/reports/shipments/timeline']"
                                            [queryParams]="{ shipmentId: shipment.id }"
                                            [pTooltip]="'View Timeline & Audit'"
                                        />
                                    </div>
                                </td>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="rowexpansion" let-shipment>
                            <tr>
                                <td colspan="6" class="p-0">
                                    <div class="p-6 bg-gray-50">
                                        @if (shipment.loadingDisposition) {
                                            <div class="flex items-center justify-center py-8">
                                                <i class="pi pi-spinner pi-spin text-2xl text-gray-400"></i>
                                                <span class="ml-2 text-gray-500">Loading disposition data...</span>
                                            </div>
                                        } @else if (shipment.disposition) {
                                            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                                <!-- Previous Review -->
                                                <div class="bg-white p-4 rounded-lg border border-neutral-150">
                                                    <h4 class="text-sm font-semibold text-gray-700 mb-3">Previous Review</h4>
                                                    <div class="space-y-2 text-sm">
                                                        <div class="flex justify-between">
                                                            <span class="text-gray-500">Previously Reviewed:</span>
                                                            <span class="font-medium">{{ shipment.disposition.isPrevReviewed ? 'Yes' : 'No' }}</span>
                                                        </div>
                                                        @if (shipment.disposition.previousReviewReference) {
                                                            <div class="flex justify-between">
                                                                <span class="text-gray-500">Reference:</span>
                                                                <span class="font-medium">{{ shipment.disposition.previousReviewReference }}</span>
                                                            </div>
                                                        }
                                                    </div>
                                                </div>

                                                <!-- Deviations -->
                                                <div class="bg-white p-4 rounded-lg border border-neutral-150">
                                                    <h4 class="text-sm font-semibold text-gray-700 mb-3">Deviations</h4>
                                                    <div class="space-y-2 text-sm">
                                                        <div class="flex justify-between">
                                                            <span class="text-gray-500">Fabricator Deviation:</span>
                                                            <span class="font-medium">{{ shipment.disposition.fabricatorDeviationNumber || '—' }}</span>
                                                        </div>
                                                        <div class="flex justify-between">
                                                            <span class="text-gray-500">Rework Number:</span>
                                                            <span class="font-medium">{{ shipment.disposition.fabricatorReworkNumber || '—' }}</span>
                                                        </div>
                                                    </div>
                                                </div>

                                                <!-- Document Acceptability -->
                                                <div class="bg-white p-4 rounded-lg border border-neutral-150">
                                                    <h4 class="text-sm font-semibold text-gray-700 mb-3">Document Acceptability</h4>
                                                    <div class="space-y-2 text-sm">
                                                        <div class="flex justify-between items-center">
                                                            <span class="text-gray-500">Fab CoA:</span>
                                                            <span [ngClass]="getAcceptabilityClass(shipment.disposition.isFabCoaAcceptable)">
                                                                {{ formatBoolean(shipment.disposition.isFabCoaAcceptable) }}
                                                            </span>
                                                        </div>
                                                        <div class="flex justify-between items-center">
                                                            <span class="text-gray-500">Fab CoC:</span>
                                                            <span [ngClass]="getAcceptabilityClass(shipment.disposition.isFabCocAcceptable)">
                                                                {{ formatBoolean(shipment.disposition.isFabCocAcceptable) }}
                                                            </span>
                                                        </div>
                                                        <div class="flex justify-between items-center">
                                                            <span class="text-gray-500">Batch Certificate:</span>
                                                            <span [ngClass]="getAcceptabilityClass(shipment.disposition.isBatchCertificateAcceptable)">
                                                                {{ formatBoolean(shipment.disposition.isBatchCertificateAcceptable) }}
                                                            </span>
                                                        </div>
                                                        <div class="flex justify-between items-center">
                                                            <span class="text-gray-500">Packaging Inspection:</span>
                                                            <span [ngClass]="getAcceptabilityClass(shipment.disposition.isPackagingInspectionAcceptable)">
                                                                {{ formatBoolean(shipment.disposition.isPackagingInspectionAcceptable) }}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>

                                                <!-- Testing Requirements -->
                                                <div class="bg-white p-4 rounded-lg border border-neutral-150">
                                                    <h4 class="text-sm font-semibold text-gray-700 mb-3">Testing Requirements</h4>
                                                    <div class="flex flex-wrap gap-2">
                                                        @if (shipment.disposition.isExemptFromTesting) {
                                                            <span class="px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded">Exempt</span>
                                                        }
                                                        @if (shipment.disposition.isFullTestingRequired) {
                                                            <span class="px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded">Full Testing</span>
                                                        }
                                                        @if (shipment.disposition.isAnnualConfirmatoryRequired) {
                                                            <span class="px-2 py-1 bg-purple-100 text-purple-700 text-xs rounded">Confirmatory</span>
                                                        }
                                                        @if (shipment.disposition.isIdentityTestingRequired) {
                                                            <span class="px-2 py-1 bg-amber-100 text-amber-700 text-xs rounded">ID Testing</span>
                                                        }
                                                        @if (!shipment.disposition.isExemptFromTesting && !shipment.disposition.isFullTestingRequired && !shipment.disposition.isAnnualConfirmatoryRequired && !shipment.disposition.isIdentityTestingRequired) {
                                                            <span class="text-gray-400 text-sm">Not specified</span>
                                                        }
                                                    </div>
                                                </div>

                                                <!-- Final Disposition (if available) -->
                                                @if (shipment.disposition.finalDisposition) {
                                                    <div class="bg-white p-4 rounded-lg border border-neutral-150 md:col-span-2">
                                                        <h4 class="text-sm font-semibold text-gray-700 mb-3">Final Disposition</h4>
                                                        <div class="grid grid-cols-2 gap-4 text-sm">
                                                            <div class="flex justify-between">
                                                                <span class="text-gray-500">Status:</span>
                                                                <span class="font-medium">{{ shipment.disposition.finalDisposition.status || '—' }}</span>
                                                            </div>
                                                            <div class="flex justify-between">
                                                                <span class="text-gray-500">Quantity:</span>
                                                                <span class="font-medium">
                                                                    {{ shipment.disposition.finalDisposition.qtyValue || '—' }}
                                                                    {{ shipment.disposition.finalDisposition.qtyUnit || '' }}
                                                                </span>
                                                            </div>
                                                            <div class="flex justify-between">
                                                                <span class="text-gray-500">Total Units:</span>
                                                                <span class="font-medium">{{ shipment.disposition.finalDisposition.totalUnitsReceived || '—' }}</span>
                                                            </div>
                                                            <div class="flex justify-between">
                                                                <span class="text-gray-500">For Inspection:</span>
                                                                <span class="font-medium">{{ shipment.disposition.finalDisposition.unitsForInspection || '—' }}</span>
                                                            </div>
                                                        </div>
                                                        @if (shipment.disposition.finalDisposition.commentsRaw) {
                                                            <div class="mt-3 pt-3 border-t border-gray-100">
                                                                <span class="text-gray-500 text-xs">Comments:</span>
                                                                <p class="text-sm mt-1">{{ shipment.disposition.finalDisposition.commentsRaw }}</p>
                                                            </div>
                                                        }
                                                    </div>
                                                }
                                            </div>
                                        } @else {
                                            <div class="text-center py-8 text-gray-500">
                                                <i class="pi pi-info-circle text-2xl mb-2 block"></i>
                                                <p>No disposition record found for this shipment</p>
                                            </div>
                                        }
                                    </div>
                                </td>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="emptymessage">
                            <tr>
                                <td colspan="6" class="text-center py-12">
                                    <div class="text-gray-500">
                                        <i class="pi pi-file text-4xl mb-3 block"></i>
                                        <p class="text-lg font-medium">No shipments found</p>
                                        <p class="text-sm mt-1">Try adjusting your search</p>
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
            [header]="'Disposition Details - ' + (selectedShipment()?.shipmentRef || '')"
            [modal]="true"
            [style]="{ width: '800px' }"
            [draggable]="false"
            [resizable]="false"
        >
            @if (selectedShipment()?.disposition) {
                <div class="grid grid-cols-2 gap-6">
                    <!-- Left Column -->
                    <div class="space-y-4">
                        <div class="bg-gray-50 p-4 rounded-lg">
                            <h5 class="font-semibold text-gray-700 mb-2">Shipment Info</h5>
                            <p class="text-sm"><span class="text-gray-500">Ref:</span> {{ selectedShipment()?.shipmentRef }}</p>
                            <p class="text-sm"><span class="text-gray-500">Customer:</span> {{ selectedShipment()?.customerName || '—' }}</p>
                            <p class="text-sm"><span class="text-gray-500">Product:</span> {{ selectedShipment()?.productNameAndSize || '—' }}</p>
                        </div>
                    </div>
                    <!-- Right Column -->
                    <div class="space-y-4">
                        <div class="bg-gray-50 p-4 rounded-lg">
                            <h5 class="font-semibold text-gray-700 mb-2">Review Status</h5>
                            <p class="text-sm">
                                <span class="text-gray-500">Updated:</span>
                                {{ formatDate(selectedShipment()?.disposition?.updatedAt) }}
                            </p>
                        </div>
                    </div>
                </div>
            }
        </p-dialog>

        <p-toast position="bottom-right" />
    `,
})
export class DispositionReportComponent implements OnInit {
    private reportsService = inject(ReportsService);
    private messageService = inject(MessageService);
    private fb = inject(FormBuilder);

    shipments = signal<ShipmentWithDisposition[]>([]);
    filteredShipments = signal<ShipmentWithDisposition[]>([]);
    loading = signal(false);
    filterForm: FormGroup;
    expandedRows: { [key: string]: boolean } = {};
    detailDialogVisible = false;
    selectedShipment = signal<ShipmentWithDisposition | null>(null);

    // Computed counts
    dispositionCount = computed(() => 
        this.filteredShipments().filter(s => s.disposition !== null && s.disposition !== undefined).length
    );
    
    releasedCount = computed(() => 
        this.filteredShipments().filter(s => 
            s.disposition?.finalDisposition?.status === 'Released' || 
            s.projectStatus === 'Released'
        ).length
    );
    
    rejectedCount = computed(() => 
        this.filteredShipments().filter(s => 
            s.disposition?.finalDisposition?.status === 'Rejected' || 
            s.disposition?.finalDisposition?.status === 'Quarantine' ||
            s.projectStatus === 'Rejected'
        ).length
    );

    // Chart data
    dispositionStatusChart = computed(() => {
        const shipments = this.filteredShipments();
        const statusCounts: Record<string, number> = {
            'Released': 0,
            'Pending': 0,
            'Quarantine': 0,
            'Rejected': 0,
            'No Disposition': 0
        };
        
        shipments.forEach(s => {
            if (s.disposition?.finalDisposition?.status) {
                const status = s.disposition.finalDisposition.status;
                statusCounts[status] = (statusCounts[status] || 0) + 1;
            } else {
                statusCounts['No Disposition']++;
            }
        });

        return {
            labels: Object.keys(statusCounts).filter(k => statusCounts[k] > 0),
            datasets: [{
                data: Object.values(statusCounts).filter(v => v > 0),
                backgroundColor: ['#22c55e', '#f59e0b', '#f97316', '#ef4444', '#9ca3af'],
                borderWidth: 0
            }]
        };
    });

    testingRequirementsChart = computed(() => {
        const shipments = this.filteredShipments();
        let exempt = 0, full = 0, confirmatory = 0, identity = 0;
        
        shipments.forEach(s => {
            if (s.disposition) {
                if (s.disposition.isExemptFromTesting) exempt++;
                if (s.disposition.isFullTestingRequired) full++;
                if (s.disposition.isAnnualConfirmatoryRequired) confirmatory++;
                if (s.disposition.isIdentityTestingRequired) identity++;
            }
        });

        return {
            labels: ['Exempt', 'Full Testing', 'Confirmatory', 'Identity'],
            datasets: [{
                label: 'Shipments',
                data: [exempt, full, confirmatory, identity],
                backgroundColor: ['#9ca3af', '#3b82f6', '#8b5cf6', '#f59e0b'],
                borderRadius: 6
            }]
        };
    });

    pieChartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { position: 'right' as const, labels: { usePointStyle: true, padding: 16 } }
        }
    };

    barChartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: 'y' as const,
        plugins: { legend: { display: false } },
        scales: {
            x: { beginAtZero: true, ticks: { stepSize: 1 } },
            y: { grid: { display: false } }
        }
    };

    constructor() {
        this.filterForm = this.fb.group({
            searchTerm: [''],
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
        this.reportsService.getShipmentStatusDashboard().subscribe({
            next: (data) => {
                // Initialize shipments with loading state
                const shipmentsWithDisposition: ShipmentWithDisposition[] = data.map((s) => ({ 
                    ...s, 
                    disposition: null, 
                    loadingDisposition: true 
                }));
                this.shipments.set(shipmentsWithDisposition);
                this.applyFilters();

                // Load all dispositions in parallel
                this.loadAllDispositions(shipmentsWithDisposition);
            },
            error: (error: unknown) => {
                console.error('Error loading shipments:', error);
                let errorMessage = 'Failed to load shipment data';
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

    private loadAllDispositions(shipments: ShipmentWithDisposition[]): void {
        if (shipments.length === 0) {
            this.loading.set(false);
            return;
        }

        // Create an array of observables for each shipment's disposition
        const dispositionRequests = shipments.map((shipment) =>
            this.reportsService.getDispositionRecord(shipment.id).pipe(
                catchError((error) => {
                    console.warn(`Failed to load disposition for shipment ${shipment.id}:`, error);
                    return of(null);
                })
            )
        );

        // Execute all requests in parallel
        forkJoin(dispositionRequests).subscribe({
            next: (dispositions) => {
                // Update each shipment with its disposition data
                const updatedShipments = shipments.map((shipment, index) => ({
                    ...shipment,
                    disposition: dispositions[index],
                    loadingDisposition: false,
                }));

                this.shipments.set(updatedShipments);
                this.applyFilters();
                this.loading.set(false);
            },
            error: (error) => {
                console.error('Error loading dispositions:', error);
                // Mark all as not loading even on error
                const updatedShipments = shipments.map((shipment) => ({
                    ...shipment,
                    loadingDisposition: false,
                }));
                this.shipments.set(updatedShipments);
                this.applyFilters();
                this.loading.set(false);
            },
        });
    }

    loadDisposition(shipment: ShipmentWithDisposition): void {
        // Skip if currently loading
        if (shipment.loadingDisposition) {
            return;
        }
        // Skip if already attempted to load (disposition is not undefined)
        // undefined = not loaded yet, null = loaded but no data exists, object = loaded with data
        if (shipment.disposition !== undefined) {
            return;
        }

        shipment.loadingDisposition = true;
        this.reportsService.getDispositionRecord(shipment.id).subscribe({
            next: (disposition) => {
                shipment.disposition = disposition; // Could be DispositionRecord or null
                shipment.loadingDisposition = false;
                // Update signals to reflect the change
                this.shipments.update((current) => [...current]);
                this.applyFilters();
            },
            error: (error: unknown) => {
                console.error('Error loading disposition:', error);
                shipment.disposition = null; // Mark as attempted (failed)
                shipment.loadingDisposition = false;
            },
        });
    }

    applyFilters(): void {
        const { searchTerm } = this.filterForm.value;
        let filtered = [...this.shipments()];

        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            filtered = filtered.filter(
                (s) =>
                    (s.shipmentRef || '').toLowerCase().includes(term) ||
                    (s.customerName || '').toLowerCase().includes(term) ||
                    (s.productNameAndSize || '').toLowerCase().includes(term),
            );
        }

        this.filteredShipments.set(filtered);
    }

    clearFilters(): void {
        this.filterForm.reset();
    }

    viewDispositionDetails(shipment: ShipmentWithDisposition): void {
        this.selectedShipment.set(shipment);
        if (!shipment.disposition && !shipment.loadingDisposition) {
            this.loadDisposition(shipment);
        }
        this.detailDialogVisible = true;
    }

    getStatusSeverity(status: string | null): 'success' | 'info' | 'warning' | 'danger' | 'secondary' {
        switch (status) {
            case 'Completed':
                return 'success';
            case 'In Progress':
                return 'info';
            case 'Pending Review':
                return 'warning';
            case 'Draft':
                return 'secondary';
            default:
                return 'secondary';
        }
    }

    getAcceptabilityClass(value: boolean | null): string {
        if (value === true) return 'text-emerald-600 font-medium';
        if (value === false) return 'text-red-600 font-medium';
        return 'text-gray-400';
    }

    formatBoolean(value: boolean | null): string {
        if (value === true) return 'Yes';
        if (value === false) return 'No';
        return '—';
    }

    formatDate(date: string | null | undefined): string {
        if (!date) return '—';
        return new Date(date).toLocaleDateString('en-CA', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    }
}




