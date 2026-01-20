import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { DropdownModule } from 'primeng/dropdown';
import { CalendarModule } from 'primeng/calendar';
import { ToastModule } from 'primeng/toast';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { ChartModule } from 'primeng/chart';
import { HeaderComponent } from '@/app/shared/components';
import { APP_CONFIG } from '@environments/environment';

interface Deviation {
    id: string;
    deviationNumber: string;
    productId: string;
    productName?: string;
    description: string | null;
    referenceNote: string | null;
    dateOpened: string | null;
    dateClosed: string | null;
    status: string | null;
    impact: string | null;
    resolution: string | null;
    createdAt: string;
    updatedAt: string;
}

@Component({
    selector: 'qc-product-deviations-report',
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
        ChartModule,
        RouterLink,
        HeaderComponent,
    ],
    providers: [MessageService],
    template: `
        <qc-header title="Product Deviations Report">
            <div class="flex gap-4">
                <p-button
                    label="Export CSV"
                    icon="pi pi-download"
                    severity="secondary"
                    variant="outlined"
                    (click)="exportToCsv()"
                    [disabled]="loading() || filteredDeviations().length === 0"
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
                            <p class="text-sm text-gray-500 mb-1">Total Deviations</p>
                            <p class="text-2xl font-bold text-gray-800">{{ totalDeviations() }}</p>
                        </div>
                        <div class="p-3 bg-gray-100 rounded-lg">
                            <i class="pi pi-exclamation-triangle text-gray-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Open</p>
                            <p class="text-2xl font-bold text-red-600">{{ openDeviations() }}</p>
                        </div>
                        <div class="p-3 bg-red-50 rounded-lg">
                            <i class="pi pi-clock text-red-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">In Progress</p>
                            <p class="text-2xl font-bold text-amber-600">{{ inProgressDeviations() }}</p>
                        </div>
                        <div class="p-3 bg-amber-50 rounded-lg">
                            <i class="pi pi-spinner text-amber-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Closed</p>
                            <p class="text-2xl font-bold text-emerald-600">{{ closedDeviations() }}</p>
                        </div>
                        <div class="p-3 bg-emerald-50 rounded-lg">
                            <i class="pi pi-check-circle text-emerald-600 text-xl"></i>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Charts Section -->
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">Deviations by Status</h3>
                    <div style="height: 280px">
                        <p-chart type="doughnut" [data]="statusChart()" [options]="pieChartOptions" />
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">Deviations Over Time</h3>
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
                        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Search</label>
                                <input
                                    type="text"
                                    pInputText
                                    placeholder="Search deviations..."
                                    class="w-full"
                                    formControlName="searchTerm"
                                />
                            </div>
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Status</label>
                                <p-dropdown
                                    [options]="statusOptions"
                                    formControlName="status"
                                    placeholder="All statuses"
                                    [showClear]="true"
                                    styleClass="w-full"
                                />
                            </div>
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Date Opened</label>
                                <p-calendar
                                    formControlName="dateRange"
                                    selectionMode="range"
                                    placeholder="Select date range"
                                    [showIcon]="true"
                                    styleClass="w-full"
                                    dateFormat="yy-mm-dd"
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

                    <!-- Data Table -->
                    <p-table
                        [value]="filteredDeviations()"
                        [paginator]="true"
                        [rows]="10"
                        [rowsPerPageOptions]="[10, 25, 50]"
                        [showCurrentPageReport]="true"
                        currentPageReportTemplate="Showing {first} to {last} of {totalRecords} deviations"
                        styleClass="p-datatable-sm"
                        responsiveLayout="scroll"
                        [loading]="loading()"
                        [sortField]="'dateOpened'"
                        [sortOrder]="-1"
                    >
                        <ng-template pTemplate="header">
                            <tr>
                                <th pSortableColumn="deviationNumber" style="width: 150px">
                                    Deviation # <p-sortIcon field="deviationNumber" />
                                </th>
                                <th pSortableColumn="productName">Product <p-sortIcon field="productName" /></th>
                                <th>Description</th>
                                <th pSortableColumn="status" style="width: 120px">
                                    Status <p-sortIcon field="status" />
                                </th>
                                <th pSortableColumn="dateOpened" style="width: 110px">
                                    Opened <p-sortIcon field="dateOpened" />
                                </th>
                                <th pSortableColumn="dateClosed" style="width: 110px">
                                    Closed <p-sortIcon field="dateClosed" />
                                </th>
                                <th style="width: 60px"></th>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="body" let-deviation>
                            <tr>
                                <td>
                                    <span class="font-mono font-medium text-lime-600">
                                        {{ deviation.deviationNumber }}
                                    </span>
                                </td>
                                <td>
                                    <a
                                        [routerLink]="['/mpd/products', deviation.productId]"
                                        class="text-lime-600 hover:underline"
                                    >
                                        {{ deviation.productName || 'Unknown Product' }}
                                    </a>
                                </td>
                                <td>
                                    <div class="max-w-md">
                                        <p class="text-sm truncate" [pTooltip]="deviation.description">
                                            {{ deviation.description || '—' }}
                                        </p>
                                        @if (deviation.impact) {
                                            <p class="text-xs text-gray-400 mt-1 truncate">
                                                Impact: {{ deviation.impact }}
                                            </p>
                                        }
                                    </div>
                                </td>
                                <td>
                                    <p-tag
                                        [value]="deviation.status || 'Unknown'"
                                        [severity]="getStatusSeverity(deviation.status)"
                                    />
                                </td>
                                <td>
                                    <span class="text-sm">{{ formatDate(deviation.dateOpened) }}</span>
                                </td>
                                <td>
                                    <span class="text-sm" [ngClass]="{ 'text-gray-300': !deviation.dateClosed }">
                                        {{ formatDate(deviation.dateClosed) || '—' }}
                                    </span>
                                </td>
                                <td>
                                    <p-button
                                        icon="pi pi-eye"
                                        variant="text"
                                        severity="secondary"
                                        size="small"
                                        (click)="viewDetails(deviation)"
                                        [pTooltip]="'View details'"
                                    />
                                </td>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="emptymessage">
                            <tr>
                                <td colspan="7" class="text-center py-12">
                                    <div class="text-gray-500">
                                        <i class="pi pi-check-circle text-4xl mb-3 block text-emerald-300"></i>
                                        <p class="text-lg font-medium">No deviations found</p>
                                        <p class="text-sm mt-1">
                                            @if (filterForm.value.searchTerm || filterForm.value.status) {
                                                Try adjusting your filters
                                            } @else {
                                                Great! No product deviations recorded
                                            }
                                        </p>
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
export class ProductDeviationsReportComponent implements OnInit {
    private http = inject(HttpClient);
    private messageService = inject(MessageService);
    private fb = inject(FormBuilder);

    deviations = signal<Deviation[]>([]);
    filteredDeviations = signal<Deviation[]>([]);
    loading = signal(false);
    filterForm: FormGroup;

    statusOptions = [
        { label: 'Open', value: 'Open' },
        { label: 'In Progress', value: 'In Progress' },
        { label: 'Closed', value: 'Closed' },
    ];

    // Computed statistics
    totalDeviations = computed(() => this.filteredDeviations().length);
    
    openDeviations = computed(() =>
        this.filteredDeviations().filter((d) => d.status === 'Open').length,
    );

    inProgressDeviations = computed(() =>
        this.filteredDeviations().filter((d) => d.status === 'In Progress').length,
    );

    closedDeviations = computed(() =>
        this.filteredDeviations().filter((d) => d.status === 'Closed').length,
    );

    // Chart data
    statusChart = computed(() => {
        const open = this.openDeviations();
        const inProgress = this.inProgressDeviations();
        const closed = this.closedDeviations();

        return {
            labels: ['Open', 'In Progress', 'Closed'],
            datasets: [{
                data: [open, inProgress, closed],
                backgroundColor: ['#ef4444', '#f59e0b', '#22c55e'],
                borderWidth: 0
            }]
        };
    });

    timelineChart = computed(() => {
        const deviations = this.filteredDeviations();
        const monthCounts: Record<string, { opened: number; closed: number }> = {};
        
        // Get last 6 months
        const months: string[] = [];
        for (let i = 5; i >= 0; i--) {
            const date = new Date();
            date.setMonth(date.getMonth() - i);
            const key = date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
            months.push(key);
            monthCounts[key] = { opened: 0, closed: 0 };
        }

        deviations.forEach(d => {
            if (d.dateOpened) {
                const date = new Date(d.dateOpened);
                const key = date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
                if (monthCounts[key]) monthCounts[key].opened++;
            }
            if (d.dateClosed) {
                const date = new Date(d.dateClosed);
                const key = date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
                if (monthCounts[key]) monthCounts[key].closed++;
            }
        });

        return {
            labels: months,
            datasets: [
                { label: 'Opened', data: months.map(m => monthCounts[m].opened), borderColor: '#ef4444', backgroundColor: 'rgba(239, 68, 68, 0.1)', tension: 0.3, fill: true },
                { label: 'Closed', data: months.map(m => monthCounts[m].closed), borderColor: '#22c55e', backgroundColor: 'rgba(34, 197, 94, 0.1)', tension: 0.3, fill: true }
            ]
        };
    });

    pieChartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '60%',
        plugins: { legend: { position: 'right' as const, labels: { usePointStyle: true, padding: 16 } } }
    };

    lineChartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom' as const } },
        scales: {
            y: { beginAtZero: true, ticks: { stepSize: 1 }, grid: { color: '#f3f4f6' } },
            x: { grid: { display: false } }
        }
    };

    constructor() {
        this.filterForm = this.fb.group({
            searchTerm: [''],
            status: [null],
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
        
        // Note: This endpoint would need to be implemented on the backend
        // For now, we'll show an empty state gracefully
        this.http.get<{ data: Deviation[] }>(`${APP_CONFIG.apiUrl}/deviations`).subscribe({
            next: (response) => {
                this.deviations.set(response.data || []);
                this.applyFilters();
                this.loading.set(false);
            },
            error: (error: HttpErrorResponse) => {
                console.error('Error loading deviations:', error);
                // Show empty state instead of error since endpoint might not exist yet
                this.deviations.set([]);
                this.filteredDeviations.set([]);
                this.loading.set(false);
                
                if (error.status !== 404) {
                    this.messageService.add({
                        severity: 'warn',
                        summary: 'Note',
                        detail: 'Deviations data is currently unavailable',
                    });
                }
            },
        });
    }

    applyFilters(): void {
        const { searchTerm, status, dateRange } = this.filterForm.value;
        let filtered = [...this.deviations()];

        // Search filter
        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            filtered = filtered.filter(
                (d) =>
                    (d.deviationNumber || '').toLowerCase().includes(term) ||
                    (d.productName || '').toLowerCase().includes(term) ||
                    (d.description || '').toLowerCase().includes(term) ||
                    (d.impact || '').toLowerCase().includes(term),
            );
        }

        // Status filter
        if (status) {
            filtered = filtered.filter((d) => d.status === status);
        }

        // Date range filter
        if (dateRange && dateRange.length === 2 && dateRange[0] && dateRange[1]) {
            const startDate = new Date(dateRange[0]);
            const endDate = new Date(dateRange[1]);
            endDate.setHours(23, 59, 59, 999);

            filtered = filtered.filter((d) => {
                if (!d.dateOpened) return false;
                const openedDate = new Date(d.dateOpened);
                return openedDate >= startDate && openedDate <= endDate;
            });
        }

        this.filteredDeviations.set(filtered);
    }

    clearFilters(): void {
        this.filterForm.reset();
    }

    getStatusSeverity(status: string | null): 'success' | 'info' | 'warning' | 'danger' | 'secondary' {
        switch (status) {
            case 'Closed':
                return 'success';
            case 'In Progress':
                return 'warning';
            case 'Open':
                return 'danger';
            default:
                return 'secondary';
        }
    }

    formatDate(date: string | null): string {
        if (!date) return '';
        return new Date(date).toLocaleDateString('en-CA');
    }

    viewDetails(deviation: Deviation): void {
        // Could open a dialog with full details
        this.messageService.add({
            severity: 'info',
            summary: deviation.deviationNumber,
            detail: deviation.description || 'No description available',
            life: 5000,
        });
    }

    exportToCsv(): void {
        const deviations = this.filteredDeviations();
        const headers = [
            'Deviation Number',
            'Product',
            'Description',
            'Impact',
            'Resolution',
            'Status',
            'Date Opened',
            'Date Closed',
            'Reference Note',
        ];

        const rows = deviations.map((d) => [
            d.deviationNumber,
            d.productName || '',
            d.description || '',
            d.impact || '',
            d.resolution || '',
            d.status || '',
            d.dateOpened || '',
            d.dateClosed || '',
            d.referenceNote || '',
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
        link.download = `product-deviations-${new Date().toISOString().slice(0, 10)}.csv`;
        link.click();
        window.URL.revokeObjectURL(url);

        this.messageService.add({
            severity: 'success',
            summary: 'Export Complete',
            detail: `Exported ${deviations.length} deviations to CSV`,
        });
    }
}




