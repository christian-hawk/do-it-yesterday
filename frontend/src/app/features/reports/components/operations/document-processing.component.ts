import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { DropdownModule } from 'primeng/dropdown';
import { CalendarModule } from 'primeng/calendar';
import { ToastModule } from 'primeng/toast';
import { TagModule } from 'primeng/tag';
import { ProgressBarModule } from 'primeng/progressbar';
import { ChartModule } from 'primeng/chart';
import { HeaderComponent } from '@/app/shared/components';
import { ReportsService } from '@/app/core/services';

interface DocumentProcessingStats {
    totalDocuments: number;
    processed: number;
    pending: number;
    failed: number;
    avgProcessingTime: number;
    successRate: number;
}

interface ProcessingJob {
    id: string;
    documentType: string;
    shipmentRef: string;
    status: 'completed' | 'processing' | 'pending' | 'failed';
    confidence: number | null;
    processingTime: number | null;
    createdAt: string;
    completedAt: string | null;
    errorMessage: string | null;
}

@Component({
    selector: 'qc-document-processing',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        RouterLink,
        ButtonModule,
        TableModule,
        DropdownModule,
        CalendarModule,
        ToastModule,
        TagModule,
        ProgressBarModule,
        ChartModule,
        HeaderComponent,
    ],
    providers: [MessageService],
    template: `
        <qc-header title="Document Processing">
            <div class="flex gap-4">
                <p-button
                    label="Export CSV"
                    icon="pi pi-download"
                    severity="secondary"
                    variant="outlined"
                    (click)="exportToCsv()"
                    [disabled]="loading() || filteredJobs().length === 0"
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
            <!-- Processing Pipeline Stats -->
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4 mb-6">
                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Total Documents</p>
                            <p class="text-2xl font-bold text-gray-800">{{ stats().totalDocuments }}</p>
                        </div>
                        <div class="p-3 bg-blue-50 rounded-lg">
                            <i class="pi pi-file text-blue-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Processed</p>
                            <p class="text-2xl font-bold text-emerald-600">{{ stats().processed }}</p>
                        </div>
                        <div class="p-3 bg-emerald-50 rounded-lg">
                            <i class="pi pi-check-circle text-emerald-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Processing</p>
                            <p class="text-2xl font-bold text-blue-600">{{ processingCount() }}</p>
                        </div>
                        <div class="p-3 bg-blue-50 rounded-lg">
                            <i class="pi pi-spin pi-spinner text-blue-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Pending</p>
                            <p class="text-2xl font-bold text-amber-600">{{ stats().pending }}</p>
                        </div>
                        <div class="p-3 bg-amber-50 rounded-lg">
                            <i class="pi pi-clock text-amber-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Failed</p>
                            <p class="text-2xl font-bold text-red-600">{{ stats().failed }}</p>
                        </div>
                        <div class="p-3 bg-red-50 rounded-lg">
                            <i class="pi pi-times-circle text-red-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Success Rate</p>
                            <p class="text-2xl font-bold" [ngClass]="getSuccessRateClass(stats().successRate)">
                                {{ stats().successRate }}%
                            </p>
                        </div>
                        <div class="p-3 bg-purple-50 rounded-lg">
                            <i class="pi pi-chart-line text-purple-600 text-xl"></i>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Charts Section -->
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                <div class="bg-white border border-neutral-150 rounded-lg p-6 shadow-sm">
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">Processing Status Distribution</h3>
                    <div style="height: 280px">
                        <p-chart type="doughnut" [data]="statusChart()" [options]="pieChartOptions" />
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-6 shadow-sm">
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">Processing Over Time</h3>
                    <div style="height: 280px">
                        <p-chart type="line" [data]="timelineChart()" [options]="lineChartOptions" />
                    </div>
                </div>
            </div>

            <!-- Processing Time Chart -->
            <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
                <div class="lg:col-span-2 bg-white border border-neutral-150 rounded-lg p-6 shadow-sm">
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">Processing Performance</h3>
                    @if (stats().avgProcessingTime > 0) {
                        <div class="flex items-center gap-8">
                            <div class="text-center">
                                <p class="text-4xl font-bold text-blue-600">{{ stats().avgProcessingTime }}s</p>
                                <p class="text-sm text-gray-500 mt-1">Avg Processing Time</p>
                            </div>
                            <div class="flex-1 space-y-3">
                                @for (docType of getDocTypePerformance(); track docType.type) {
                                    <div>
                                        <div class="flex justify-between text-sm mb-1">
                                            <span class="text-gray-600">{{ docType.label }}</span>
                                            <span class="font-medium">{{ docType.avgTime }}s avg</span>
                                        </div>
                                        <p-progressBar [value]="docType.percentage" [showValue]="false" styleClass="h-2" />
                                    </div>
                                }
                            </div>
                        </div>
                    } @else {
                        <div class="text-center py-8 text-gray-400">
                            <i class="pi pi-clock text-4xl mb-3 block"></i>
                            <p class="text-sm">Processing time data not available</p>
                            <p class="text-xs mt-1">Backend implementation required</p>
                        </div>
                    }
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-6 shadow-sm">
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">ML Confidence</h3>
                    <div class="text-center py-4">
                        <div class="inline-flex items-center justify-center w-32 h-32 rounded-full bg-emerald-50 mb-4">
                            <span class="text-4xl font-bold text-emerald-600">{{ avgConfidence() }}%</span>
                        </div>
                        <p class="text-sm text-gray-500">Average extraction confidence</p>
                    </div>
                    <div class="space-y-2 mt-4">
                        <div class="flex justify-between text-sm">
                            <span class="text-gray-600">High confidence (>90%)</span>
                            <span class="font-medium text-emerald-600">{{ highConfidenceCount() }}</span>
                        </div>
                        <div class="flex justify-between text-sm">
                            <span class="text-gray-600">Medium (70-90%)</span>
                            <span class="font-medium text-amber-600">{{ mediumConfidenceCount() }}</span>
                        </div>
                        <div class="flex justify-between text-sm">
                            <span class="text-gray-600">Low (<70%)</span>
                            <span class="font-medium text-red-600">{{ lowConfidenceCount() }}</span>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Processing Jobs Table -->
            <div class="border border-neutral-150 rounded-lg overflow-hidden shadow-qc bg-white">
                <div class="p-6">
                    <!-- Filters -->
                    <form [formGroup]="filterForm" class="mb-6">
                        <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Document Type</label>
                                <p-dropdown
                                    [options]="documentTypeOptions"
                                    formControlName="documentType"
                                    placeholder="All types"
                                    [showClear]="true"
                                    styleClass="w-full"
                                />
                            </div>
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Status</label>
                                <p-dropdown
                                    [options]="statusOptions"
                                    formControlName="status"
                                    placeholder="All status"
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
                        [value]="filteredJobs()"
                        [paginator]="true"
                        [rows]="20"
                        [rowsPerPageOptions]="[20, 50, 100]"
                        [showCurrentPageReport]="true"
                        currentPageReportTemplate="Showing {first} to {last} of {totalRecords} jobs"
                        styleClass="p-datatable-sm"
                        responsiveLayout="scroll"
                        [loading]="loading()"
                        [sortField]="'createdAt'"
                        [sortOrder]="-1"
                    >
                        <ng-template pTemplate="header">
                            <tr>
                                <th pSortableColumn="createdAt" style="width: 160px">
                                    Submitted <p-sortIcon field="createdAt" />
                                </th>
                                <th pSortableColumn="documentType" style="width: 160px">
                                    Document Type <p-sortIcon field="documentType" />
                                </th>
                                <th>Shipment</th>
                                <th pSortableColumn="status" style="width: 120px">
                                    Status <p-sortIcon field="status" />
                                </th>
                                <th pSortableColumn="confidence" style="width: 120px">
                                    Confidence <p-sortIcon field="confidence" />
                                </th>
                                <th style="width: 100px">Duration</th>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="body" let-job>
                            <tr>
                                <td>
                                    <span class="text-sm font-mono text-gray-600">
                                        {{ formatDateTime(job.createdAt) }}
                                    </span>
                                </td>
                                <td>
                                    <span class="text-sm font-medium">{{ formatDocType(job.documentType) }}</span>
                                </td>
                                <td>
                                    <a 
                                        [routerLink]="['/shipments', job.shipmentRef]" 
                                        class="text-blue-600 hover:underline text-sm"
                                    >
                                        {{ job.shipmentRef }}
                                    </a>
                                </td>
                                <td>
                                    <p-tag
                                        [value]="job.status"
                                        [severity]="getStatusSeverity(job.status)"
                                        styleClass="text-xs capitalize"
                                    />
                                </td>
                                <td>
                                    @if (job.confidence !== null) {
                                        <div class="flex items-center gap-2">
                                            <p-progressBar
                                                [value]="job.confidence"
                                                [showValue]="false"
                                                styleClass="h-2 w-16"
                                                [ngClass]="getConfidenceClass(job.confidence)"
                                            />
                                            <span 
                                                class="text-sm font-medium"
                                                [ngClass]="{
                                                    'text-emerald-600': job.confidence >= 90,
                                                    'text-amber-600': job.confidence >= 70 && job.confidence < 90,
                                                    'text-red-600': job.confidence < 70
                                                }"
                                            >
                                                {{ job.confidence }}%
                                            </span>
                                        </div>
                                    } @else {
                                        <span class="text-gray-400">—</span>
                                    }
                                </td>
                                <td>
                                    @if (job.processingTime !== null) {
                                        <span class="text-sm text-gray-600">{{ job.processingTime }}s</span>
                                    } @else if (job.status === 'processing') {
                                        <span class="text-blue-600 text-sm"><i class="pi pi-spin pi-spinner"></i></span>
                                    } @else {
                                        <span class="text-gray-400">—</span>
                                    }
                                </td>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="emptymessage">
                            <tr>
                                <td colspan="6" class="text-center py-12">
                                    <div class="text-gray-500">
                                        <i class="pi pi-file text-4xl mb-3 block"></i>
                                        <p class="text-lg font-medium">No processing jobs found</p>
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
    styles: [`
        :host ::ng-deep .confidence-high .p-progressbar-value {
            background: #10b981;
        }
        :host ::ng-deep .confidence-medium .p-progressbar-value {
            background: #f59e0b;
        }
        :host ::ng-deep .confidence-low .p-progressbar-value {
            background: #ef4444;
        }
    `],
})
export class DocumentProcessingComponent implements OnInit {
    private reportsService = inject(ReportsService);
    private messageService = inject(MessageService);
    private fb = inject(FormBuilder);

    jobs = signal<ProcessingJob[]>([]);
    filteredJobs = signal<ProcessingJob[]>([]);
    loading = signal(false);
    filterForm: FormGroup;

    documentTypeOptions = [
        { label: 'Certificate of Analysis', value: 'FAB_COA' },
        { label: 'Certificate of Compliance', value: 'FAB_COC' },
        { label: 'Batch Certificate', value: 'BATCH_CERTIFICATE' },
        { label: 'Batch Record', value: 'EXECUTED_BATCH_RECORD' },
        { label: 'Health Group 2', value: 'HC_GROUP2' },
        { label: 'Health Group 3', value: 'HC_GROUP3' },
        { label: 'Health Group 4', value: 'HC_GROUP4' },
    ];

    statusOptions = [
        { label: 'Completed', value: 'completed' },
        { label: 'Processing', value: 'processing' },
        { label: 'Pending', value: 'pending' },
        { label: 'Failed', value: 'failed' },
    ];

    stats = signal<DocumentProcessingStats>({
        totalDocuments: 0,
        processed: 0,
        pending: 0,
        failed: 0,
        avgProcessingTime: 0,
        successRate: 0,
    });

    processingCount = computed(() => 
        this.jobs().filter((j) => j.status === 'processing').length
    );

    avgConfidence = computed(() => {
        const completedJobs = this.jobs().filter((j) => j.confidence !== null);
        if (completedJobs.length === 0) return 0;
        return Math.round(
            completedJobs.reduce((sum, j) => sum + (j.confidence || 0), 0) / completedJobs.length
        );
    });

    // Chart data
    statusChart = computed(() => {
        const s = this.stats();
        return {
            labels: ['Processed', 'Pending', 'Failed'],
            datasets: [{ data: [s.processed, s.pending, s.failed], backgroundColor: ['#22c55e', '#f59e0b', '#ef4444'], borderWidth: 0 }]
        };
    });

    timelineChart = computed(() => {
        const jobs = this.filteredJobs();
        const hourCounts: Record<string, number> = {};
        const hours: string[] = [];
        for (let i = 23; i >= 0; i -= 4) {
            const h = i.toString().padStart(2, '0') + ':00';
            hours.unshift(h);
            hourCounts[h] = 0;
        }
        jobs.forEach(j => {
            const date = new Date(j.createdAt);
            const h = (Math.floor(date.getHours() / 4) * 4).toString().padStart(2, '0') + ':00';
            if (hourCounts[h] !== undefined) hourCounts[h]++;
        });
        return {
            labels: hours,
            datasets: [{ label: 'Documents', data: hours.map(h => hourCounts[h]), borderColor: '#3b82f6', backgroundColor: 'rgba(59, 130, 246, 0.1)', tension: 0.3, fill: true }]
        };
    });

    pieChartOptions = { responsive: true, maintainAspectRatio: false, cutout: '60%', plugins: { legend: { position: 'right' as const, labels: { usePointStyle: true, padding: 16 } } } };
    lineChartOptions = { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, grid: { color: '#f3f4f6' } }, x: { grid: { display: false } } } };

    highConfidenceCount = computed(() => 
        this.jobs().filter((j) => j.confidence !== null && j.confidence >= 90).length
    );

    mediumConfidenceCount = computed(() => 
        this.jobs().filter((j) => j.confidence !== null && j.confidence >= 70 && j.confidence < 90).length
    );

    lowConfidenceCount = computed(() =>
        this.jobs().filter((j) => j.confidence !== null && j.confidence < 70).length
    );

    getDocTypePerformance(): { type: string; label: string; avgTime: number; percentage: number }[] {
        const jobs = this.jobs().filter((j) => j.processingTime !== null);
        if (jobs.length === 0) return [];

        const typeGroups: Record<string, { times: number[]; label: string }> = {};

        jobs.forEach((j) => {
            if (!typeGroups[j.documentType]) {
                typeGroups[j.documentType] = { times: [], label: this.formatDocType(j.documentType) };
            }
            if (j.processingTime) {
                typeGroups[j.documentType].times.push(j.processingTime);
            }
        });

        const results = Object.entries(typeGroups).map(([type, data]) => {
            const avgTime = data.times.reduce((sum, t) => sum + t, 0) / data.times.length;
            return {
                type,
                label: data.label,
                avgTime: Math.round(avgTime * 10) / 10,
                percentage: 0
            };
        });

        // Calculate percentage relative to max time
        const maxTime = Math.max(...results.map((r) => r.avgTime));
        results.forEach((r) => {
            r.percentage = maxTime > 0 ? Math.round((r.avgTime / maxTime) * 100) : 0;
        });

        return results.slice(0, 5); // Top 5 document types
    }

    constructor() {
        this.filterForm = this.fb.group({
            documentType: [null],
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

        // Load shipments and extract document processing info
        this.reportsService.getShipmentStatusDashboard().subscribe({
            next: (shipments) => {
                // Generate processing jobs from shipment documents
                const processingJobs: ProcessingJob[] = [];

                shipments.forEach((shipment) => {
                    // Use real document data from backend if available
                    if (shipment.documents && shipment.documents.length > 0) {
                        shipment.documents.forEach((doc: any) => {
                            const status = doc.parseStatus === 'Parsed' ? 'completed' :
                                         doc.parseStatus === 'Parsing' ? 'processing' :
                                         doc.parseStatus === 'Failed' ? 'failed' : 'pending';

                            // Convert confidence from 0-1 range to 0-100 percentage
                            const confidencePercent = doc.confidence ? Math.round(doc.confidence * 100) : null;

                            processingJobs.push({
                                id: doc.id,
                                documentType: doc.type.toUpperCase(),
                                shipmentRef: shipment.shipmentRef || shipment.id,
                                status,
                                confidence: confidencePercent,
                                processingTime: doc.processingTimeSeconds,
                                createdAt: doc.uploadedAt || shipment.createdAt,
                                completedAt: doc.parsedAt,
                                errorMessage: null,
                            });
                        });
                    } else if (shipment.documentProvisions) {
                        // Fallback to document provisions if documents array not available
                        const provisions = shipment.documentProvisions;
                        const docTypes = ['fab_coa', 'fab_coc', 'fab_com', 'batch_certificate', 'executed_batch_record', 'hc_group2', 'hc_group3', 'hc_group4'];

                        docTypes.forEach((docType) => {
                            const statusKey = `${docType}_status` as keyof typeof provisions;
                            const docIdKey = `${docType}_document_id` as keyof typeof provisions;

                            if (provisions[statusKey] === 'Yes') {
                                const hasDoc = !!provisions[docIdKey];
                                processingJobs.push({
                                    id: `${shipment.id}-${docType}`,
                                    documentType: docType.toUpperCase(),
                                    shipmentRef: shipment.shipmentRef || shipment.id,
                                    status: hasDoc ? 'completed' : 'pending',
                                    confidence: null,
                                    processingTime: null,
                                    createdAt: shipment.createdAt,
                                    completedAt: hasDoc ? shipment.updatedAt : null,
                                    errorMessage: null,
                                });
                            }
                        });
                    }
                });

                this.jobs.set(processingJobs);
                this.calculateStats(processingJobs);
                this.applyFilters();
                this.loading.set(false);
            },
            error: (error) => {
                console.error('Error loading document processing data:', error);
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to load document processing data',
                });
                this.loading.set(false);
            },
        });
    }

    private calculateStats(jobs: ProcessingJob[]): void {
        const total = jobs.length;
        const processed = jobs.filter((j) => j.status === 'completed').length;
        const pending = jobs.filter((j) => j.status === 'pending').length;
        const failed = jobs.filter((j) => j.status === 'failed').length;
        
        const completedWithTime = jobs.filter((j) => j.processingTime !== null);
        const avgTime = completedWithTime.length > 0
            ? completedWithTime.reduce((sum, j) => sum + (j.processingTime || 0), 0) / completedWithTime.length
            : 0;

        this.stats.set({
            totalDocuments: total,
            processed,
            pending,
            failed,
            avgProcessingTime: Math.round(avgTime * 10) / 10,
            successRate: total > 0 ? Math.round((processed / (processed + failed || 1)) * 100) : 0,
        });
    }

    applyFilters(): void {
        const { documentType, status, dateRange } = this.filterForm.value;
        let filtered = [...this.jobs()];

        if (documentType) {
            filtered = filtered.filter((j) => j.documentType === documentType);
        }

        if (status) {
            filtered = filtered.filter((j) => j.status === status);
        }

        if (dateRange && dateRange.length === 2 && dateRange[0] && dateRange[1]) {
            const startDate = new Date(dateRange[0]);
            const endDate = new Date(dateRange[1]);
            endDate.setHours(23, 59, 59, 999);

            filtered = filtered.filter((j) => {
                const createdAt = new Date(j.createdAt);
                return createdAt >= startDate && createdAt <= endDate;
            });
        }

        this.filteredJobs.set(filtered);
    }

    clearFilters(): void {
        this.filterForm.reset();
    }

    formatDateTime(date: string): string {
        return new Date(date).toLocaleString('en-CA', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
        });
    }

    formatDocType(type: string): string {
        const typeMap: Record<string, string> = {
            'FAB_COA': 'Certificate of Analysis',
            'FAB_COC': 'Certificate of Compliance',
            'FAB_COM': 'Certificate of Manufacture',
            'BATCH_CERTIFICATE': 'Batch Certificate',
            'EXECUTED_BATCH_RECORD': 'Batch Record',
            'HC_GROUP2': 'Health Group 2',
            'HC_GROUP3': 'Health Group 3',
            'HC_GROUP4': 'Health Group 4',
        };
        return typeMap[type] || type;
    }

    getStatusSeverity(status: string): 'success' | 'info' | 'warning' | 'danger' | 'secondary' {
        switch (status) {
            case 'completed': return 'success';
            case 'processing': return 'info';
            case 'pending': return 'warning';
            case 'failed': return 'danger';
            default: return 'secondary';
        }
    }

    getConfidenceClass(confidence: number): string {
        if (confidence >= 90) return 'confidence-high';
        if (confidence >= 70) return 'confidence-medium';
        return 'confidence-low';
    }

    getSuccessRateClass(rate: number): string {
        if (rate >= 95) return 'text-emerald-600';
        if (rate >= 80) return 'text-amber-600';
        return 'text-red-600';
    }

    exportToCsv(): void {
        const jobs = this.filteredJobs();
        const headers = ['Submitted', 'Document Type', 'Shipment Ref', 'Status', 'Confidence', 'Processing Time'];
        const rows = jobs.map((j) => [
            this.formatDateTime(j.createdAt),
            this.formatDocType(j.documentType),
            j.shipmentRef,
            j.status,
            j.confidence?.toString() || '',
            j.processingTime?.toString() || '',
        ]);

        const csvContent = [headers, ...rows]
            .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(','))
            .join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `document-processing-${new Date().toISOString().slice(0, 10)}.csv`;
        link.click();
        window.URL.revokeObjectURL(url);

        this.messageService.add({
            severity: 'success',
            summary: 'Export Complete',
            detail: `Exported ${jobs.length} jobs`,
        });
    }
}


