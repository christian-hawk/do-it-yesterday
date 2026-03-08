import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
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
import { ToolbarModule } from 'primeng/toolbar';
import { ProgressBarModule } from 'primeng/progressbar';
import { TooltipModule } from 'primeng/tooltip';
import { CardModule } from 'primeng/card';
import { ChipModule } from 'primeng/chip';
import { ChartModule } from 'primeng/chart';
import { HeaderComponent } from '@/app/shared/components';
import { ReportsService, ShipmentReportItem, ShipmentReportFilters } from '@/app/core/services';

interface StatusOption {
    label: string;
    value: string;
}

@Component({
    selector: 'qc-shipment-status-dashboard',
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
        ToolbarModule,
        ProgressBarModule,
        TooltipModule,
        CardModule,
        ChipModule,
        ChartModule,
        RouterLink,
        HeaderComponent,
    ],
    providers: [MessageService],
    template: `
        <qc-header title="Shipment Status Dashboard">
            <div class="flex gap-4">
                <p-button
                    label="Export CSV"
                    icon="pi pi-download"
                    severity="secondary"
                    variant="outlined"
                    (click)="exportToCsv()"
                    [disabled]="loading() || filteredShipments().length === 0"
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
                            <p class="text-sm text-gray-500 mb-1">Total Shipments</p>
                            <p class="text-2xl font-bold text-gray-800">{{ totalShipments() }}</p>
                        </div>
                        <div class="p-3 bg-blue-50 rounded-lg">
                            <i class="pi pi-truck text-blue-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">In Progress</p>
                            <p class="text-2xl font-bold text-blue-600">{{ inProgressCount() }}</p>
                        </div>
                        <div class="p-3 bg-blue-50 rounded-lg">
                            <i class="pi pi-spinner text-blue-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">With Errors</p>
                            <p class="text-2xl font-bold text-red-600">{{ withErrorsCount() }}</p>
                        </div>
                        <div class="p-3 bg-red-50 rounded-lg">
                            <i class="pi pi-exclamation-triangle text-red-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Avg Progress</p>
                            <p class="text-2xl font-bold text-emerald-600">{{ avgProgress() }}%</p>
                        </div>
                        <div class="p-3 bg-emerald-50 rounded-lg">
                            <i class="pi pi-chart-line text-emerald-600 text-xl"></i>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Charts Section -->
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">Status Distribution</h3>
                    <div style="height: 280px">
                        <p-chart type="doughnut" [data]="statusChartData()" [options]="pieChartOptions" />
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">Shipments by Month</h3>
                    <div style="height: 280px">
                        <p-chart type="bar" [data]="monthlyChartData()" [options]="barChartOptions" />
                    </div>
                </div>
            </div>

            <!-- Main Table Card -->
            <div class="border border-neutral-150 rounded-lg overflow-hidden shadow-qc bg-white">
                <div class="p-6">
                    <!-- Filters -->
                    <form [formGroup]="filterForm" class="mb-6">
                        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Search</label>
                                <input
                                    type="text"
                                    pInputText
                                    placeholder="Search shipments..."
                                    class="w-full"
                                    formControlName="searchTerm"
                                />
                            </div>
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Status</label>
                                <p-dropdown
                                    [options]="statusOptions"
                                    formControlName="projectStatus"
                                    placeholder="All statuses"
                                    [showClear]="true"
                                    styleClass="w-full"
                                    appendTo="body"
                                />
                            </div>
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Has Errors</label>
                                <p-dropdown
                                    [options]="errorOptions"
                                    formControlName="hasErrors"
                                    placeholder="Any"
                                    [showClear]="true"
                                    styleClass="w-full"
                                    appendTo="body"
                                />
                            </div>
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Date Range</label>
                                <p-calendar
                                    formControlName="dateRange"
                                    selectionMode="range"
                                    placeholder="Select date range"
                                    [showIcon]="true"
                                    styleClass="w-full"
                                    dateFormat="yy-mm-dd"
                                    appendTo="body"
                                />
                            </div>
                        </div>
                        <div class="flex justify-end mt-4 gap-2">
                            <p-button
                                label="Clear Filters"
                                severity="secondary"
                                variant="text"
                                size="small"
                                (click)="clearFilters()"
                            />
                        </div>
                    </form>

                    <!-- Data Table -->
                    <p-table
                        [value]="filteredShipments()"
                        [paginator]="true"
                        [rows]="10"
                        [rowsPerPageOptions]="[10, 25, 50, 100]"
                        [showCurrentPageReport]="true"
                        currentPageReportTemplate="Showing {first} to {last} of {totalRecords} shipments"
                        styleClass="p-datatable-sm"
                        responsiveLayout="scroll"
                        [loading]="loading()"
                        [sortField]="'createdAt'"
                        [sortOrder]="-1"
                    >
                        <ng-template pTemplate="header">
                            <tr>
                                <th pSortableColumn="shipmentRef" style="width: 140px">
                                    Shipment Ref <p-sortIcon field="shipmentRef" />
                                </th>
                                <th pSortableColumn="customerName">Customer <p-sortIcon field="customerName" /></th>
                                <th pSortableColumn="productNameAndSize">Product <p-sortIcon field="productNameAndSize" /></th>
                                <th pSortableColumn="projectStatus" style="width: 120px">
                                    Status <p-sortIcon field="projectStatus" />
                                </th>
                                <th pSortableColumn="progressPercent" style="width: 150px">
                                    Progress <p-sortIcon field="progressPercent" />
                                </th>
                                <th style="width: 120px">Validation</th>
                                <th style="width: 100px">Documents</th>
                                <th pSortableColumn="createdAt" style="width: 110px">
                                    Created <p-sortIcon field="createdAt" />
                                </th>
                                <th style="width: 60px"></th>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="body" let-shipment>
                            <tr>
                                <td>
                                    <a
                                        [routerLink]="['/release', shipment.id]"
                                        class="text-lime-600 hover:underline font-medium"
                                    >
                                        {{ shipment.shipmentRef || shipment.id.slice(0, 8) }}
                                    </a>
                                </td>
                                <td>
                                    <span class="font-medium">{{ shipment.customerName || '—' }}</span>
                                </td>
                                <td>
                                    <span class="text-sm">{{ shipment.productNameAndSize || '—' }}</span>
                                    <span *ngIf="shipment.fabricator" class="block text-xs text-gray-400">
                                        {{ shipment.fabricator }}
                                    </span>
                                </td>
                                <td>
                                    <p-tag
                                        [value]="shipment.projectStatus || 'Unknown'"
                                        [severity]="getStatusSeverity(shipment.projectStatus)"
                                    />
                                </td>
                                <td>
                                    <div class="flex items-center gap-2">
                                        <p-progressBar
                                            [value]="shipment.progressPercent || 0"
                                            [showValue]="false"
                                            styleClass="h-2 w-20"
                                        />
                                        <span class="text-xs text-gray-600 w-10">
                                            {{ shipment.progressPercent || 0 }}%
                                        </span>
                                    </div>
                                </td>
                                <td>
                                    <div class="flex items-center gap-2">
                                        @if (shipment.validationErrorsCount > 0) {
                                            <span
                                                class="px-2 py-0.5 bg-red-50 text-red-700 text-xs font-medium rounded"
                                                [pTooltip]="'Validation errors'"
                                            >
                                                {{ shipment.validationErrorsCount }} errors
                                            </span>
                                        }
                                        @if (shipment.validationWarningsCount > 0) {
                                            <span
                                                class="px-2 py-0.5 bg-amber-50 text-amber-700 text-xs font-medium rounded"
                                                [pTooltip]="'Validation warnings'"
                                            >
                                                {{ shipment.validationWarningsCount }} warnings
                                            </span>
                                        }
                                        @if (!shipment.validationErrorsCount && !shipment.validationWarningsCount) {
                                            <span class="text-xs text-gray-400">—</span>
                                        }
                                    </div>
                                </td>
                                <td>
                                    <div class="flex gap-1">
                                        @for (doc of getDocumentStatusIcons(shipment); track doc.key) {
                                            <span
                                                class="w-5 h-5 rounded flex items-center justify-center text-xs"
                                                [ngClass]="doc.class"
                                                [pTooltip]="doc.tooltip"
                                            >
                                                <i [class]="doc.icon"></i>
                                            </span>
                                        }
                                    </div>
                                </td>
                                <td>
                                    <span class="text-xs text-gray-500">
                                        {{ formatDate(shipment.createdAt) }}
                                    </span>
                                </td>
                                <td>
                                    <p-button
                                        icon="pi pi-external-link"
                                        variant="text"
                                        severity="secondary"
                                        size="small"
                                        [routerLink]="['/release', shipment.id]"
                                        [pTooltip]="'View details'"
                                    />
                                </td>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="emptymessage">
                            <tr>
                                <td colspan="9" class="text-center py-12">
                                    <div class="text-gray-500">
                                        <i class="pi pi-inbox text-4xl mb-3 block"></i>
                                        <p class="text-lg font-medium">No shipments found</p>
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
export class ShipmentStatusDashboardComponent implements OnInit {
    private reportsService = inject(ReportsService);
    private messageService = inject(MessageService);
    private fb = inject(FormBuilder);

    shipments = signal<ShipmentReportItem[]>([]);
    filteredShipments = signal<ShipmentReportItem[]>([]);
    loading = signal(false);
    filterForm: FormGroup;

    statusOptions: StatusOption[] = [
        { label: 'Draft', value: 'Draft' },
        { label: 'In Progress', value: 'In Progress' },
        { label: 'Pending Review', value: 'Pending Review' },
        { label: 'Completed', value: 'Completed' },
        { label: 'On Hold', value: 'On Hold' },
    ];

    errorOptions = [
        { label: 'Yes', value: true },
        { label: 'No', value: false },
    ];

    // Computed statistics
    totalShipments = computed(() => this.filteredShipments().length);
    
    inProgressCount = computed(() =>
        this.filteredShipments().filter(
            (s) => s.projectStatus === 'In Progress' || (s.isDraft === false && (s.progressPercent || 0) < 100),
        ).length,
    );

    withErrorsCount = computed(() =>
        this.filteredShipments().filter((s) => (s.validationErrorsCount || 0) > 0).length,
    );

    avgProgress = computed(() => {
        const shipments = this.filteredShipments();
        if (shipments.length === 0) return 0;
        const sum = shipments.reduce((acc, s) => acc + (s.progressPercent || 0), 0);
        return Math.round(sum / shipments.length);
    });

    // Chart data computations
    statusChartData = computed(() => {
        const shipments = this.filteredShipments();
        const statusCounts: Record<string, number> = {};
        
        shipments.forEach(s => {
            const status = s.projectStatus || 'Unknown';
            statusCounts[status] = (statusCounts[status] || 0) + 1;
        });

        const labels = Object.keys(statusCounts);
        const data = Object.values(statusCounts);
        const colors = labels.map(label => this.getStatusColor(label));

        return {
            labels,
            datasets: [{
                data,
                backgroundColor: colors,
                hoverBackgroundColor: colors.map(c => this.darkenColor(c)),
                borderWidth: 0,
            }]
        };
    });

    monthlyChartData = computed(() => {
        const shipments = this.filteredShipments();
        const monthCounts: Record<string, number> = {};
        
        // Get last 6 months
        const months: string[] = [];
        for (let i = 5; i >= 0; i--) {
            const date = new Date();
            date.setMonth(date.getMonth() - i);
            const key = date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
            months.push(key);
            monthCounts[key] = 0;
        }

        shipments.forEach(s => {
            if (s.createdAt) {
                const date = new Date(s.createdAt);
                const key = date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
                if (monthCounts[key] !== undefined) {
                    monthCounts[key]++;
                }
            }
        });

        return {
            labels: months,
            datasets: [{
                label: 'Shipments',
                data: months.map(m => monthCounts[m]),
                backgroundColor: '#84cc16',
                borderRadius: 6,
                barThickness: 40,
            }]
        };
    });

    pieChartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                position: 'right' as const,
                labels: {
                    usePointStyle: true,
                    padding: 16,
                    font: { size: 12 }
                }
            }
        },
        cutout: '60%',
    };

    barChartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { display: false }
        },
        scales: {
            y: {
                beginAtZero: true,
                ticks: { stepSize: 1 },
                grid: { color: '#f3f4f6' }
            },
            x: {
                grid: { display: false }
            }
        }
    };

    constructor() {
        this.filterForm = this.fb.group({
            searchTerm: [''],
            projectStatus: [null],
            hasErrors: [null],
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
        this.reportsService.getShipmentStatusDashboard().subscribe({
            next: (data) => {
                this.shipments.set(data);
                this.applyFilters();
                this.loading.set(false);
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

    applyFilters(): void {
        const { searchTerm, projectStatus, hasErrors, dateRange } = this.filterForm.value;
        let filtered = [...this.shipments()];

        // Search filter
        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            filtered = filtered.filter(
                (s) =>
                    (s.shipmentRef || '').toLowerCase().includes(term) ||
                    (s.customerName || '').toLowerCase().includes(term) ||
                    (s.productNameAndSize || '').toLowerCase().includes(term) ||
                    (s.fabricator || '').toLowerCase().includes(term),
            );
        }

        // Status filter
        if (projectStatus) {
            filtered = filtered.filter((s) => s.projectStatus === projectStatus);
        }

        // Errors filter
        if (hasErrors !== null && hasErrors !== undefined) {
            if (hasErrors) {
                filtered = filtered.filter((s) => (s.validationErrorsCount || 0) > 0);
            } else {
                filtered = filtered.filter((s) => (s.validationErrorsCount || 0) === 0);
            }
        }

        // Date range filter
        if (dateRange && dateRange.length === 2 && dateRange[0] && dateRange[1]) {
            const startDate = new Date(dateRange[0]);
            const endDate = new Date(dateRange[1]);
            endDate.setHours(23, 59, 59, 999);

            filtered = filtered.filter((s) => {
                const createdAt = new Date(s.createdAt);
                return createdAt >= startDate && createdAt <= endDate;
            });
        }

        this.filteredShipments.set(filtered);
    }

    clearFilters(): void {
        this.filterForm.reset();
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
            case 'On Hold':
                return 'danger';
            default:
                return 'secondary';
        }
    }

    getDocumentStatusIcons(shipment: ShipmentReportItem): Array<{ key: string; icon: string; class: string; tooltip: string }> {
        const provisions = shipment.documentProvisions || {};
        const icons: Array<{ key: string; icon: string; class: string; tooltip: string }> = [];

        // Check if using new structure
        const isNewStructure = Object.values(provisions).some(
            (v) => v && typeof v === 'object' && ('required' in v || 'provided' in v)
        );

        if (isNewStructure) {
            // New database structure
            const newDocTypes = [
                { key: 'certificate_of_analysis', label: 'CoA' },
                { key: 'certificate_of_compliance', label: 'CoC' },
                { key: 'batch_certificate', label: 'Batch' },
                { key: 'receiving_inspection_form', label: 'RIF' },
            ];

            newDocTypes.forEach(({ key, label }) => {
                const docProvision = (provisions as any)[key];
                if (docProvision?.required) {
                    if (docProvision?.provided) {
                        icons.push({
                            key,
                            icon: 'pi pi-check',
                            class: 'bg-emerald-100 text-emerald-600',
                            tooltip: `${label}: Uploaded`,
                        });
                    } else {
                        icons.push({
                            key,
                            icon: 'pi pi-clock',
                            class: 'bg-amber-100 text-amber-600',
                            tooltip: `${label}: Required`,
                        });
                    }
                }
            });
        } else {
            // Legacy structure
            const documentTypes = [
                { key: 'fab_coa', label: 'CoA' },
                { key: 'fab_coc', label: 'CoC' },
                { key: 'batch_certificate', label: 'Batch Cert' },
            ];

            documentTypes.forEach(({ key, label }) => {
                const statusKey = `${key}_status` as keyof typeof provisions;
                const docIdKey = `${key}_document_id` as keyof typeof provisions;
                const status = provisions[statusKey];
                const docId = provisions[docIdKey];

                if (status === 'Yes') {
                    if (docId) {
                        icons.push({
                            key,
                            icon: 'pi pi-check',
                            class: 'bg-emerald-100 text-emerald-600',
                            tooltip: `${label}: Uploaded`,
                        });
                    } else {
                        icons.push({
                            key,
                            icon: 'pi pi-clock',
                            class: 'bg-amber-100 text-amber-600',
                            tooltip: `${label}: Required`,
                        });
                    }
                } else if (status === 'N/A') {
                    icons.push({
                        key,
                        icon: 'pi pi-minus',
                        class: 'bg-gray-100 text-gray-400',
                        tooltip: `${label}: N/A`,
                    });
                }
            });
        }

        return icons;
    }

    formatDate(date: string | null): string {
        if (!date) return '—';
        return new Date(date).toLocaleDateString('en-CA');
    }

    exportToCsv(): void {
        const csvContent = this.reportsService.exportShipmentsToCsv(this.filteredShipments());
        this.reportsService.downloadCsv(csvContent, `shipment-status-report-${new Date().toISOString().slice(0, 10)}.csv`);
        this.messageService.add({
            severity: 'success',
            summary: 'Export Complete',
            detail: `Exported ${this.filteredShipments().length} shipments to CSV`,
        });
    }

    private getStatusColor(status: string): string {
        const colors: Record<string, string> = {
            'Completed': '#22c55e',
            'Released': '#22c55e',
            'In Progress': '#3b82f6',
            'Quality Review': '#8b5cf6',
            'Pending Review': '#f59e0b',
            'Received': '#06b6d4',
            'Draft': '#9ca3af',
            'On Hold': '#ef4444',
            'Rejected': '#dc2626',
            'Quarantine': '#f97316',
            'Unknown': '#6b7280',
        };
        return colors[status] || '#6b7280';
    }

    private darkenColor(hex: string): string {
        const num = parseInt(hex.replace('#', ''), 16);
        const amt = -30;
        const R = Math.max(0, Math.min(255, (num >> 16) + amt));
        const G = Math.max(0, Math.min(255, ((num >> 8) & 0x00FF) + amt));
        const B = Math.max(0, Math.min(255, (num & 0x0000FF) + amt));
        return `#${(1 << 24 | R << 16 | G << 8 | B).toString(16).slice(1)}`;
    }
}




