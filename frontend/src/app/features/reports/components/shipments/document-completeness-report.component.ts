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
import { ToastModule } from 'primeng/toast';
import { TagModule } from 'primeng/tag';
import { ProgressBarModule } from 'primeng/progressbar';
import { TooltipModule } from 'primeng/tooltip';
import { ChipModule } from 'primeng/chip';
import { ChartModule } from 'primeng/chart';
import { HeaderComponent } from '@/app/shared/components';
import { ReportsService, DocumentCompletenessItem } from '@/app/core/services';

@Component({
    selector: 'qc-document-completeness-report',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        ButtonModule,
        TableModule,
        InputTextModule,
        DropdownModule,
        ToastModule,
        TagModule,
        ProgressBarModule,
        TooltipModule,
        ChipModule,
        ChartModule,
        RouterLink,
        HeaderComponent,
    ],
    providers: [MessageService],
    template: `
        <qc-header title="Document Completeness Report">
            <div class="flex gap-4">
                <p-button
                    label="Export CSV"
                    icon="pi pi-download"
                    severity="secondary"
                    variant="outlined"
                    (click)="exportToCsv()"
                    [disabled]="loading() || filteredItems().length === 0"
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
                            <p class="text-2xl font-bold text-gray-800">{{ totalItems() }}</p>
                        </div>
                        <div class="p-3 bg-blue-50 rounded-lg">
                            <i class="pi pi-truck text-blue-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Complete</p>
                            <p class="text-2xl font-bold text-emerald-600">{{ completeCount() }}</p>
                        </div>
                        <div class="p-3 bg-emerald-50 rounded-lg">
                            <i class="pi pi-check-circle text-emerald-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Incomplete</p>
                            <p class="text-2xl font-bold text-amber-600">{{ incompleteCount() }}</p>
                        </div>
                        <div class="p-3 bg-amber-50 rounded-lg">
                            <i class="pi pi-exclamation-circle text-amber-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Avg Completeness</p>
                            <p class="text-2xl font-bold text-blue-600">{{ avgCompleteness() }}%</p>
                        </div>
                        <div class="p-3 bg-blue-50 rounded-lg">
                            <i class="pi pi-chart-pie text-blue-600 text-xl"></i>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Charts Section -->
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">Completeness Distribution</h3>
                    <div style="height: 280px">
                        <p-chart type="doughnut" [data]="completenessDistChart()" [options]="pieChartOptions" />
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">Document Type Status</h3>
                    <div style="height: 280px">
                        <p-chart type="bar" [data]="documentTypeChart()" [options]="stackedBarOptions" />
                    </div>
                </div>
            </div>

            <!-- Main Table Card -->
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
                                    placeholder="Search by shipment ref or customer..."
                                    class="w-full"
                                    formControlName="searchTerm"
                                />
                            </div>
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Completeness</label>
                                <p-dropdown
                                    [options]="completenessOptions"
                                    formControlName="completenessFilter"
                                    placeholder="All"
                                    [showClear]="true"
                                    styleClass="w-full"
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
                        [value]="filteredItems()"
                        [paginator]="true"
                        [rows]="10"
                        [rowsPerPageOptions]="[10, 25, 50]"
                        [showCurrentPageReport]="true"
                        currentPageReportTemplate="Showing {first} to {last} of {totalRecords} shipments"
                        styleClass="p-datatable-sm"
                        responsiveLayout="scroll"
                        [loading]="loading()"
                        [sortField]="'completenessPercent'"
                        [sortOrder]="1"
                    >
                        <ng-template pTemplate="header">
                            <tr>
                                <th pSortableColumn="shipmentRef" style="width: 150px">
                                    Shipment <p-sortIcon field="shipmentRef" />
                                </th>
                                <th pSortableColumn="customerName">Customer <p-sortIcon field="customerName" /></th>
                                <th pSortableColumn="completenessPercent" style="width: 180px">
                                    Completeness <p-sortIcon field="completenessPercent" />
                                </th>
                                <th>Required Documents</th>
                                <th>Missing Documents</th>
                                <th style="width: 80px"></th>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="body" let-item>
                            <tr [ngClass]="{ 'bg-red-50': item.completenessPercent < 50, 'bg-amber-50': item.completenessPercent >= 50 && item.completenessPercent < 100 }">
                                <td>
                                    <a
                                        [routerLink]="['/release', item.shipmentId]"
                                        class="text-lime-600 hover:underline font-medium"
                                    >
                                        {{ item.shipmentRef || item.shipmentId.slice(0, 8) }}
                                    </a>
                                </td>
                                <td>
                                    <span class="font-medium">{{ item.customerName || '—' }}</span>
                                </td>
                                <td>
                                    <div class="flex items-center gap-3">
                                        <p-progressBar
                                            [value]="item.completenessPercent"
                                            [showValue]="false"
                                            styleClass="h-2 w-24"
                                            [ngClass]="{
                                                '[&_.p-progressbar-value]:bg-red-500': item.completenessPercent < 50,
                                                '[&_.p-progressbar-value]:bg-amber-500': item.completenessPercent >= 50 && item.completenessPercent < 100,
                                                '[&_.p-progressbar-value]:bg-emerald-500': item.completenessPercent === 100
                                            }"
                                        />
                                        <p-tag
                                            [value]="item.completenessPercent + '%'"
                                            [severity]="getCompletenessSeverity(item.completenessPercent)"
                                        />
                                    </div>
                                </td>
                                <td>
                                    <div class="flex flex-wrap gap-1">
                                        @for (doc of item.requiredDocuments; track doc) {
                                            <span
                                                class="px-2 py-0.5 text-xs rounded"
                                                [ngClass]="{
                                                    'bg-emerald-100 text-emerald-700': item.uploadedDocuments.includes(doc),
                                                    'bg-red-100 text-red-700': !item.uploadedDocuments.includes(doc)
                                                }"
                                            >
                                                {{ getShortDocName(doc) }}
                                            </span>
                                        }
                                        @if (item.requiredDocuments.length === 0) {
                                            <span class="text-xs text-gray-400">No documents required</span>
                                        }
                                    </div>
                                </td>
                                <td>
                                    <div class="flex flex-wrap gap-1">
                                        @for (doc of item.missingDocuments; track doc) {
                                            <span class="px-2 py-0.5 bg-red-50 text-red-600 text-xs rounded font-medium">
                                                {{ getShortDocName(doc) }}
                                            </span>
                                        }
                                        @if (item.missingDocuments.length === 0 && item.requiredDocuments.length > 0) {
                                            <span class="px-2 py-0.5 bg-emerald-50 text-emerald-600 text-xs rounded">
                                                <i class="pi pi-check mr-1"></i> All uploaded
                                            </span>
                                        }
                                        @if (item.requiredDocuments.length === 0) {
                                            <span class="text-xs text-gray-400">—</span>
                                        }
                                    </div>
                                </td>
                                <td>
                                    <p-button
                                        icon="pi pi-external-link"
                                        variant="text"
                                        severity="secondary"
                                        size="small"
                                        [routerLink]="['/release', item.shipmentId]"
                                        [pTooltip]="'View shipment'"
                                    />
                                </td>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="emptymessage">
                            <tr>
                                <td colspan="6" class="text-center py-12">
                                    <div class="text-gray-500">
                                        <i class="pi pi-file text-4xl mb-3 block"></i>
                                        <p class="text-lg font-medium">No data found</p>
                                        <p class="text-sm mt-1">Try adjusting your filters</p>
                                    </div>
                                </td>
                            </tr>
                        </ng-template>
                    </p-table>
                </div>
            </div>

            <!-- Legend -->
            <div class="mt-6 p-4 bg-gray-50 rounded-lg border border-neutral-150">
                <h4 class="text-sm font-semibold text-gray-700 mb-3">Document Types Legend</h4>
                <div class="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    <div class="flex items-center gap-2">
                        <span class="px-2 py-0.5 bg-gray-100 text-gray-700 rounded text-xs font-medium">CoA</span>
                        <span class="text-gray-600">Certificate of Analysis</span>
                    </div>
                    <div class="flex items-center gap-2">
                        <span class="px-2 py-0.5 bg-gray-100 text-gray-700 rounded text-xs font-medium">CoC</span>
                        <span class="text-gray-600">Certificate of Compliance</span>
                    </div>
                    <div class="flex items-center gap-2">
                        <span class="px-2 py-0.5 bg-gray-100 text-gray-700 rounded text-xs font-medium">CoM</span>
                        <span class="text-gray-600">Certificate of Manufacture</span>
                    </div>
                    <div class="flex items-center gap-2">
                        <span class="px-2 py-0.5 bg-gray-100 text-gray-700 rounded text-xs font-medium">Batch</span>
                        <span class="text-gray-600">Batch Certificate</span>
                    </div>
                </div>
            </div>
        </div>

        <p-toast position="bottom-right" />
    `,
})
export class DocumentCompletenessReportComponent implements OnInit {
    private reportsService = inject(ReportsService);
    private messageService = inject(MessageService);
    private fb = inject(FormBuilder);

    items = signal<DocumentCompletenessItem[]>([]);
    filteredItems = signal<DocumentCompletenessItem[]>([]);
    loading = signal(false);
    filterForm: FormGroup;

    completenessOptions = [
        { label: 'Complete (100%)', value: 'complete' },
        { label: 'Partially Complete (50-99%)', value: 'partial' },
        { label: 'Incomplete (<50%)', value: 'incomplete' },
    ];

    // Computed statistics
    totalItems = computed(() => this.filteredItems().length);
    
    completeCount = computed(() =>
        this.filteredItems().filter((item) => item.completenessPercent === 100).length,
    );

    incompleteCount = computed(() =>
        this.filteredItems().filter((item) => item.completenessPercent < 100).length,
    );

    avgCompleteness = computed(() => {
        const items = this.filteredItems();
        if (items.length === 0) return 0;
        const sum = items.reduce((acc, item) => acc + item.completenessPercent, 0);
        return Math.round(sum / items.length);
    });

    // Chart data
    completenessDistChart = computed(() => {
        const items = this.filteredItems();
        const complete = items.filter(i => i.completenessPercent === 100).length;
        const partial = items.filter(i => i.completenessPercent >= 50 && i.completenessPercent < 100).length;
        const incomplete = items.filter(i => i.completenessPercent < 50).length;

        return {
            labels: ['Complete (100%)', 'Partial (50-99%)', 'Incomplete (<50%)'],
            datasets: [{
                data: [complete, partial, incomplete],
                backgroundColor: ['#22c55e', '#f59e0b', '#ef4444'],
                borderWidth: 0
            }]
        };
    });

    documentTypeChart = computed(() => {
        const items = this.filteredItems();
        const docTypes = ['CoA', 'CoC', 'Batch', 'EBR'];
        const fullNames: Record<string, string> = {
            'CoA': 'Certificate of Analysis (CoA)',
            'CoC': 'Certificate of Compliance (CoC)',
            'Batch': 'Batch Certificate',
            'EBR': 'Executed Batch Record'
        };
        
        const uploaded: number[] = [];
        const missing: number[] = [];

        docTypes.forEach(shortName => {
            const fullName = fullNames[shortName];
            let uploadedCount = 0;
            let missingCount = 0;
            
            items.forEach(item => {
                if (item.requiredDocuments.includes(fullName)) {
                    if (item.uploadedDocuments.includes(fullName)) {
                        uploadedCount++;
                    } else {
                        missingCount++;
                    }
                }
            });
            
            uploaded.push(uploadedCount);
            missing.push(missingCount);
        });

        return {
            labels: docTypes,
            datasets: [
                { label: 'Uploaded', data: uploaded, backgroundColor: '#22c55e', borderRadius: 4 },
                { label: 'Missing', data: missing, backgroundColor: '#ef4444', borderRadius: 4 }
            ]
        };
    });

    pieChartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '60%',
        plugins: {
            legend: { position: 'right' as const, labels: { usePointStyle: true, padding: 16 } }
        }
    };

    stackedBarOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom' as const } },
        scales: {
            x: { stacked: true, grid: { display: false } },
            y: { stacked: true, beginAtZero: true, ticks: { stepSize: 1 } }
        }
    };

    constructor() {
        this.filterForm = this.fb.group({
            searchTerm: [''],
            completenessFilter: [null],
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
        this.reportsService.getDocumentCompletenessReport().subscribe({
            next: (data) => {
                this.items.set(data);
                this.applyFilters();
                this.loading.set(false);
            },
            error: (error: unknown) => {
                console.error('Error loading document completeness data:', error);
                let errorMessage = 'Failed to load document completeness data';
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
        const { searchTerm, completenessFilter } = this.filterForm.value;
        let filtered = [...this.items()];

        // Search filter
        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            filtered = filtered.filter(
                (item) =>
                    (item.shipmentRef || '').toLowerCase().includes(term) ||
                    (item.customerName || '').toLowerCase().includes(term),
            );
        }

        // Completeness filter
        if (completenessFilter) {
            switch (completenessFilter) {
                case 'complete':
                    filtered = filtered.filter((item) => item.completenessPercent === 100);
                    break;
                case 'partial':
                    filtered = filtered.filter(
                        (item) => item.completenessPercent >= 50 && item.completenessPercent < 100,
                    );
                    break;
                case 'incomplete':
                    filtered = filtered.filter((item) => item.completenessPercent < 50);
                    break;
            }
        }

        this.filteredItems.set(filtered);
    }

    clearFilters(): void {
        this.filterForm.reset();
    }

    getCompletenessSeverity(percent: number): 'success' | 'info' | 'warning' | 'danger' {
        if (percent === 100) return 'success';
        if (percent >= 50) return 'warning';
        return 'danger';
    }

    getShortDocName(fullName: string): string {
        const shortNames: Record<string, string> = {
            'Certificate of Analysis (CoA)': 'CoA',
            'Certificate of Compliance (CoC)': 'CoC',
            'Certificate of Manufacture (CoM)': 'CoM',
            'Batch Certificate': 'Batch',
            'Executed Batch Record': 'EBR',
            'HC Group 2': 'HC-G2',
            'HC Group 3': 'HC-G3',
            'HC Group 4': 'HC-G4',
        };
        return shortNames[fullName] || fullName;
    }

    exportToCsv(): void {
        const csvContent = this.reportsService.exportDocumentCompletenessToCsv(this.filteredItems());
        this.reportsService.downloadCsv(csvContent, `document-completeness-report-${new Date().toISOString().slice(0, 10)}.csv`);
        this.messageService.add({
            severity: 'success',
            summary: 'Export Complete',
            detail: `Exported ${this.filteredItems().length} records to CSV`,
        });
    }
}




