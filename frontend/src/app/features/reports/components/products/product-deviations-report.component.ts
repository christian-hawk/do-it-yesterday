import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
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
import {
    DeviationsService,
    DeviationsResponseDto,
    DeviationStatsDto,
} from '@/app/core/services/deviations.service';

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
                    [disabled]="loading() || deviations().length === 0"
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
                            <p class="text-2xl font-bold text-gray-800">{{ stats()?.total ?? 0 }}</p>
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
                            <p class="text-2xl font-bold text-red-600">{{ stats()?.open ?? 0 }}</p>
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
                            <p class="text-2xl font-bold text-amber-600">{{ stats()?.inProgress ?? 0 }}</p>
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
                            <p class="text-2xl font-bold text-emerald-600">{{ stats()?.closed ?? 0 }}</p>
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
                        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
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
                                <label class="text-xs text-gray-500 mb-1 block">Source</label>
                                <p-dropdown
                                    [options]="sourceOptions"
                                    formControlName="source"
                                    placeholder="All sources"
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
                                    appendTo="body"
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
                        [value]="deviations()"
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
                                <th pSortableColumn="deviationNumber" style="width: 140px">
                                    Deviation # <p-sortIcon field="deviationNumber" />
                                </th>
                                <th>Product</th>
                                <th pSortableColumn="source" style="width: 110px">
                                    Source <p-sortIcon field="source" />
                                </th>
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
                                <th style="width: 90px"></th>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="body" let-deviation>
                            <tr>
                                <td>
                                    <a
                                        [routerLink]="['/reports/products/deviations', deviation.id]"
                                        class="font-mono font-medium text-lime-600 hover:underline"
                                    >
                                        {{ deviation.deviationNumber }}
                                    </a>
                                </td>
                                <td>
                                    <a
                                        [routerLink]="['/mpd/products', deviation.productId]"
                                        class="text-lime-600 hover:underline"
                                    >
                                        {{ deviation.product?.productName || 'Unknown Product' }}
                                    </a>
                                </td>
                                <td>
                                    <p-tag
                                        [value]="getSourceLabel(deviation.source)"
                                        [severity]="getSourceSeverity(deviation.source)"
                                    />
                                </td>
                                <td>
                                    <div class="max-w-md">
                                        <p class="text-sm truncate" [pTooltip]="deviation.description">
                                            {{ deviation.description || '\u2014' }}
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
                                        {{ formatDate(deviation.dateClosed) || '\u2014' }}
                                    </span>
                                </td>
                                <td>
                                    <div class="flex gap-1">
                                        <p-button
                                            icon="pi pi-eye"
                                            variant="text"
                                            severity="secondary"
                                            size="small"
                                            (click)="viewDetails(deviation)"
                                            [pTooltip]="'View details'"
                                        />
                                        <p-button
                                            icon="pi pi-file-pdf"
                                            variant="text"
                                            severity="secondary"
                                            size="small"
                                            (click)="downloadPdf(deviation)"
                                            [pTooltip]="'Export PDF'"
                                        />
                                    </div>
                                </td>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="emptymessage">
                            <tr>
                                <td colspan="8" class="text-center py-12">
                                    <div class="text-gray-500">
                                        <i class="pi pi-check-circle text-4xl mb-3 block text-emerald-300"></i>
                                        <p class="text-lg font-medium">No deviations found</p>
                                        <p class="text-sm mt-1">
                                            @if (filterForm.value.searchTerm || filterForm.value.status || filterForm.value.source) {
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
    private deviationsService = inject(DeviationsService);
    private messageService = inject(MessageService);
    private fb = inject(FormBuilder);
    private router = inject(Router);

    deviations = signal<DeviationsResponseDto[]>([]);
    stats = signal<DeviationStatsDto | null>(null);
    loading = signal(false);
    filterForm: FormGroup;

    statusOptions = [
        { label: 'Open', value: 'Open' },
        { label: 'In Progress', value: 'In Progress' },
        { label: 'Under Review', value: 'Under Review' },
        { label: 'Closed', value: 'Closed' },
        { label: 'Cancelled', value: 'Cancelled' },
    ];

    sourceOptions = [
        { label: 'Internal', value: 'Internal' },
        { label: 'Fabricator', value: 'Fabricator' },
        { label: 'Test Lab (OOS)', value: 'TestLab' },
    ];

    // Chart data from server stats
    statusChart = computed(() => {
        const s = this.stats();
        if (!s) return { labels: [], datasets: [] };

        return {
            labels: ['Open', 'In Progress', 'Closed'],
            datasets: [{
                data: [s.open, s.inProgress, s.closed],
                backgroundColor: ['#ef4444', '#f59e0b', '#22c55e'],
                borderWidth: 0,
            }],
        };
    });

    timelineChart = computed(() => {
        const s = this.stats();
        if (!s?.timeline?.length) return { labels: [], datasets: [] };

        const labels = s.timeline.map((t) => {
            const [year, month] = t.month.split('-');
            const date = new Date(+year, +month - 1);
            return date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
        });

        return {
            labels,
            datasets: [
                {
                    label: 'Opened',
                    data: s.timeline.map((t) => t.opened),
                    borderColor: '#ef4444',
                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
                    tension: 0.3,
                    fill: true,
                },
                {
                    label: 'Closed',
                    data: s.timeline.map((t) => t.closed),
                    borderColor: '#22c55e',
                    backgroundColor: 'rgba(34, 197, 94, 0.1)',
                    tension: 0.3,
                    fill: true,
                },
            ],
        };
    });

    pieChartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '60%',
        plugins: { legend: { position: 'right' as const, labels: { usePointStyle: true, padding: 16 } } },
    };

    lineChartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom' as const } },
        scales: {
            y: { beginAtZero: true, ticks: { stepSize: 1 }, grid: { color: '#f3f4f6' } },
            x: { grid: { display: false } },
        },
    };

    constructor() {
        this.filterForm = this.fb.group({
            searchTerm: [''],
            status: [null],
            source: [null],
            dateRange: [null],
        });

        this.filterForm.valueChanges.subscribe(() => {
            this.loadDeviations();
        });
    }

    ngOnInit(): void {
        this.loadData();
    }

    loadData(): void {
        this.loadStats();
        this.loadDeviations();
    }

    private loadStats(): void {
        this.deviationsService.getStats().subscribe({
            next: (stats) => this.stats.set(stats),
            error: (err) => console.error('Error loading deviation stats:', err),
        });
    }

    private loadDeviations(): void {
        this.loading.set(true);
        const { searchTerm, status, source, dateRange } = this.filterForm.value;

        const query: any = { limit: 500 };
        if (searchTerm?.trim()) query.search = searchTerm.trim();
        if (status) query.status = status;
        if (source) query.source = source;
        if (dateRange?.length === 2 && dateRange[0] && dateRange[1]) {
            query.dateFrom = new Date(dateRange[0]).toISOString().slice(0, 10);
            query.dateTo = new Date(dateRange[1]).toISOString().slice(0, 10);
        }

        this.deviationsService.getAll(query).subscribe({
            next: (result) => {
                this.deviations.set(result.items || []);
                this.loading.set(false);
            },
            error: (error) => {
                console.error('Error loading deviations:', error);
                this.deviations.set([]);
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

    clearFilters(): void {
        this.filterForm.reset();
    }

    getStatusSeverity(status: string | null): 'success' | 'info' | 'warning' | 'danger' | 'secondary' {
        switch (status) {
            case 'Closed': return 'success';
            case 'In Progress': return 'warning';
            case 'Under Review': return 'info';
            case 'Open': return 'danger';
            default: return 'secondary';
        }
    }

    getSourceLabel(source: string): string {
        switch (source) {
            case 'Fabricator': return 'Fabricator';
            case 'TestLab': return 'Test Lab';
            case 'Internal': return 'Internal';
            default: return source || 'Unknown';
        }
    }

    getSourceSeverity(source: string): 'success' | 'info' | 'warning' | 'danger' | 'secondary' {
        switch (source) {
            case 'Fabricator': return 'warning';
            case 'TestLab': return 'danger';
            case 'Internal': return 'info';
            default: return 'secondary';
        }
    }

    formatDate(date: string | null): string {
        if (!date) return '';
        return new Date(date).toLocaleDateString('en-CA');
    }

    viewDetails(deviation: DeviationsResponseDto): void {
        this.router.navigate(['/reports/products/deviations', deviation.id]);
    }

    downloadPdf(deviation: DeviationsResponseDto): void {
        this.deviationsService.exportPdf(deviation.id).subscribe({
            next: (blob) => {
                const url = window.URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = `deviation-${deviation.deviationNumber}.pdf`;
                link.click();
                window.URL.revokeObjectURL(url);
            },
            error: () => {
                this.messageService.add({
                    severity: 'error',
                    summary: 'Export Failed',
                    detail: 'Could not export PDF',
                });
            },
        });
    }

    exportToCsv(): void {
        const items = this.deviations();
        const headers = [
            'Deviation Number',
            'Product',
            'Source',
            'Description',
            'Impact',
            'Lot Number',
            'Corrective Action',
            'Preventive Action',
            'Resolution',
            'Status',
            'Date Opened',
            'Date Closed',
            'Reference Note',
        ];

        const rows = items.map((d) => [
            d.deviationNumber,
            d.product?.productName || '',
            d.source || '',
            d.description || '',
            d.impact || '',
            d.lotNumber || '',
            d.correctiveAction || '',
            d.preventiveAction || '',
            d.resolution || '',
            d.status || '',
            d.dateOpened ? String(d.dateOpened) : '',
            d.dateClosed ? String(d.dateClosed) : '',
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
            detail: `Exported ${items.length} deviations to CSV`,
        });
    }
}
