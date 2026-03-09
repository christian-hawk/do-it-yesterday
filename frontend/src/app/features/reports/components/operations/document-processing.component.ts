import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormBuilder, FormGroup, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { HttpClient, HttpParams } from '@angular/common/http';
import { MessageService } from 'primeng/api';
import { APP_CONFIG } from '@environments/environment';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { DropdownModule } from 'primeng/dropdown';
import { CalendarModule } from 'primeng/calendar';
import { ToastModule } from 'primeng/toast';
import { TagModule } from 'primeng/tag';
import { ProgressBarModule } from 'primeng/progressbar';
import { ChartModule } from 'primeng/chart';
import { TooltipModule } from 'primeng/tooltip';
import { DialogModule } from 'primeng/dialog';
import { TabViewModule } from 'primeng/tabview';
import { HeaderComponent } from '@/app/shared/components';
import { ReportsService } from '@/app/core/services';
import { MLJobStatusService } from '@/app/core/services/ml-job-status.service';
import { ProductService } from '@/app/core/services/product.service';
import { STUCK_JOB_WARNING_MS } from '@/app/core/constants/app.constants';
import { forkJoin } from 'rxjs';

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
    shipmentId?: string;
    status: 'completed' | 'processing' | 'pending' | 'failed' | 'cancelled';
    confidence: number | null;
    processingTime: number | null;
    createdAt: string;
    completedAt: string | null;
    errorMessage: string | null;
    source: 'MPD' | 'Shipment';
    filename?: string;
    mlJobStatus?: string;
    mlJobId?: string;
}

@Component({
    selector: 'qc-document-processing',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        FormsModule,
        RouterLink,
        ButtonModule,
        TableModule,
        DropdownModule,
        CalendarModule,
        ToastModule,
        TagModule,
        ProgressBarModule,
        ChartModule,
        TooltipModule,
        DialogModule,
        TabViewModule,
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
                        <div class="grid grid-cols-1 md:grid-cols-5 gap-4">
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
                                    appendTo="body"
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
                                <th pSortableColumn="source" style="width: 100px">
                                    Source <p-sortIcon field="source" />
                                </th>
                                <th pSortableColumn="documentType" style="width: 160px">
                                    Document Type <p-sortIcon field="documentType" />
                                </th>
                                <th>Reference</th>
                                <th pSortableColumn="status" style="width: 120px">
                                    Status <p-sortIcon field="status" />
                                </th>
                                <th pSortableColumn="confidence" style="width: 120px">
                                    Confidence <p-sortIcon field="confidence" />
                                </th>
                                <th style="width: 100px">Duration</th>
                                <th style="width: 100px">Actions</th>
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
                                    <p-tag
                                        [value]="job.source"
                                        [severity]="job.source === 'MPD' ? 'info' : 'secondary'"
                                        styleClass="text-xs"
                                    />
                                </td>
                                <td>
                                    <span class="text-sm font-medium">{{ formatDocType(job.documentType) }}</span>
                                    @if (job.source === 'MPD' && job.filename) {
                                        <div class="text-xs text-gray-500 mt-1">{{ job.filename }}</div>
                                    }
                                </td>
                                <td>
                                    @if (job.source === 'Shipment' && job.shipmentId) {
                                        <a
                                            [routerLink]="['/shipments', job.shipmentId]"
                                            class="text-blue-600 hover:underline text-sm"
                                        >
                                            {{ job.shipmentRef }}
                                        </a>
                                    } @else if (job.source === 'MPD') {
                                        <a
                                            [routerLink]="['/mpd/products']"
                                            class="text-blue-600 hover:underline text-sm"
                                        >
                                            {{ job.shipmentRef }}
                                        </a>
                                    } @else {
                                        <span class="text-sm text-gray-600">{{ job.shipmentRef }}</span>
                                    }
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
                                <td>
                                    <div class="flex items-center gap-2">
                                        <p-button
                                            icon="pi pi-eye"
                                            variant="text"
                                            size="small"
                                            (click)="viewJobDetails(job)"
                                            pTooltip="View Details"
                                        />
                                        @if (canCancelJob(job)) {
                                            <p-button
                                                icon="pi pi-times"
                                                severity="danger"
                                                variant="text"
                                                size="small"
                                                [loading]="cancellingDocumentId() === job.id"
                                                (click)="cancelJob(job)"
                                                pTooltip="Cancel Processing"
                                            />
                                        }
                                    </div>
                                </td>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="emptymessage">
                            <tr>
                                <td colspan="8" class="text-center py-12">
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

        <!-- Job Details Dialog -->
        <p-dialog
            [(visible)]="showDetailsDialog"
            [header]="selectedJob()?.filename || 'Job Details'"
            [modal]="true"
            [style]="{ width: '90vw', maxWidth: '1200px' }"
            [draggable]="false"
            [resizable]="false"
        >
            @if (selectedJob(); as job) {
                <p-tabView [activeIndex]="activeTabIndex()" (activeIndexChange)="activeTabIndex.set($event)">
                    <!-- Details Tab -->
                    <p-tabPanel header="Details">
                        <div class="grid grid-cols-2 gap-6 py-4">
                            <div>
                                <h3 class="text-sm font-semibold text-gray-700 mb-3">Document Information</h3>
                                <div class="space-y-2">
                                    <div class="flex justify-between">
                                        <span class="text-sm text-gray-500">Document ID:</span>
                                        <span class="text-sm font-mono text-gray-900">{{ job.id }}</span>
                                    </div>
                                    <div class="flex justify-between">
                                        <span class="text-sm text-gray-500">Source:</span>
                                        <p-tag
                                            [value]="job.source"
                                            [severity]="job.source === 'MPD' ? 'info' : 'secondary'"
                                            styleClass="text-xs"
                                        />
                                    </div>
                                    <div class="flex justify-between">
                                        <span class="text-sm text-gray-500">Document Type:</span>
                                        <span class="text-sm font-medium text-gray-900">{{ formatDocType(job.documentType) }}</span>
                                    </div>
                                    @if (job.filename) {
                                        <div class="flex justify-between">
                                            <span class="text-sm text-gray-500">Filename:</span>
                                            <span class="text-sm text-gray-900">{{ job.filename }}</span>
                                        </div>
                                    }
                                    <div class="flex justify-between">
                                        <span class="text-sm text-gray-500">Status:</span>
                                        <p-tag
                                            [value]="job.status"
                                            [severity]="getStatusSeverity(job.status)"
                                            styleClass="text-xs capitalize"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div>
                                <h3 class="text-sm font-semibold text-gray-700 mb-3">Processing Information</h3>
                                <div class="space-y-2">
                                    <div class="flex justify-between">
                                        <span class="text-sm text-gray-500">Submitted:</span>
                                        <span class="text-sm text-gray-900">{{ formatDateTime(job.createdAt) }}</span>
                                    </div>
                                    @if (job.completedAt) {
                                        <div class="flex justify-between">
                                            <span class="text-sm text-gray-500">Completed:</span>
                                            <span class="text-sm text-gray-900">{{ formatDateTime(job.completedAt) }}</span>
                                        </div>
                                    }
                                    @if (job.processingTime !== null) {
                                        <div class="flex justify-between">
                                            <span class="text-sm text-gray-500">Processing Time:</span>
                                            <span class="text-sm font-medium text-gray-900">{{ job.processingTime }}s</span>
                                        </div>
                                    }
                                    @if (job.confidence !== null) {
                                        <div class="flex justify-between">
                                            <span class="text-sm text-gray-500">Confidence:</span>
                                            <div class="flex items-center gap-2">
                                                <p-progressBar
                                                    [value]="job.confidence"
                                                    [showValue]="false"
                                                    styleClass="h-2 w-24"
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
                                        </div>
                                    }
                                    @if (job.errorMessage) {
                                        <div class="mt-4">
                                            <span class="text-sm font-semibold text-red-600">Error Message:</span>
                                            <div class="mt-1 p-2 bg-red-50 border border-red-200 rounded text-sm text-red-800">
                                                {{ job.errorMessage }}
                                            </div>
                                        </div>
                                    }
                                </div>
                            </div>
                        </div>
                    </p-tabPanel>

                    <!-- Developer Info Tab -->
                    <p-tabPanel header="Developer Info">
                        <div class="py-4">
                            <h3 class="text-sm font-semibold text-gray-700 mb-3">Technical Details</h3>
                            <div class="space-y-3">
                                @if (job.mlJobId) {
                                    <div>
                                        <span class="text-sm font-medium text-gray-500">ML Job ID:</span>
                                        <div class="mt-1 p-2 bg-gray-50 border border-gray-200 rounded">
                                            <code class="text-xs font-mono text-gray-800">{{ job.mlJobId }}</code>
                                        </div>
                                    </div>
                                } @else {
                                    <div class="mt-6 text-center py-8">
                                        <i class="pi pi-info-circle text-4xl text-gray-400 mb-3 block"></i>
                                        <p class="text-sm text-gray-500">No ML Job ID available</p>
                                        <p class="text-xs text-gray-400 mt-1">
                                            This job may not have started processing yet or was cancelled before ML processing began.
                                        </p>
                                    </div>
                                }
                                @if (job.mlJobStatus) {
                                    <div>
                                        <span class="text-sm font-medium text-gray-500">ML Job Status:</span>
                                        <div class="mt-1">
                                            <p-tag
                                                [value]="job.mlJobStatus"
                                                styleClass="text-xs"
                                            />
                                        </div>
                                    </div>
                                }

                                @if (loadingLogs()) {
                                    <div class="mt-6 text-center py-8">
                                        <i class="pi pi-spin pi-spinner text-3xl text-blue-600"></i>
                                        <p class="text-sm text-gray-500 mt-2">Loading logs...</p>
                                    </div>
                                }

                                @if (!loadingLogs() && !jobLogs() && job.mlJobId) {
                                    <div class="mt-6 text-center py-8">
                                        <i class="pi pi-exclamation-triangle text-4xl text-amber-500 mb-3 block"></i>
                                        <p class="text-sm text-gray-600">Failed to load logs</p>
                                        <p class="text-xs text-gray-400 mt-1">Check browser console for details</p>
                                    </div>
                                }

                                @if (!loadingLogs() && jobLogs(); as logs) {
                                    <!-- Summary -->
                                    @if (logs.summary) {
                                        <div class="mt-6 grid grid-cols-2 gap-4">
                                            <div class="p-3 bg-blue-50 border border-blue-200 rounded">
                                                <div class="text-xs text-blue-600 font-medium">Execution Status</div>
                                                <div class="text-sm font-semibold text-blue-900 mt-1">{{ logs.summary.executionStatus }}</div>
                                            </div>
                                            <div class="p-3 bg-green-50 border border-green-200 rounded">
                                                <div class="text-xs text-green-600 font-medium">Duration</div>
                                                <div class="text-sm font-semibold text-green-900 mt-1">
                                                    {{ logs.summary.duration !== null ? logs.summary.duration + 's' : 'N/A' }}
                                                </div>
                                            </div>
                                            <div class="p-3 bg-purple-50 border border-purple-200 rounded">
                                                <div class="text-xs text-purple-600 font-medium">State Transitions</div>
                                                <div class="text-sm font-semibold text-purple-900 mt-1">{{ logs.summary.stateTransitions }}</div>
                                            </div>
                                            <div class="p-3 bg-orange-50 border border-orange-200 rounded">
                                                <div class="text-xs text-orange-600 font-medium">Log Events</div>
                                                <div class="text-sm font-semibold text-orange-900 mt-1">{{ logs.summary.logEventsCount }}</div>
                                            </div>
                                        </div>
                                    }

                                    <!-- Step Functions History -->
                                    @if (logs.stepFunctionsHistory && logs.stepFunctionsHistory.length > 0) {
                                        <div class="mt-6">
                                            <div class="flex justify-between items-center mb-2">
                                                <h4 class="text-sm font-semibold text-gray-700">Step Functions Execution History</h4>
                                                <input
                                                    type="text"
                                                    placeholder="Search events..."
                                                    [(ngModel)]="sfnSearchTerm"
                                                    class="px-3 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                    style="width: 200px"
                                                />
                                            </div>
                                            <div class="p-4 bg-gray-900 rounded text-xs font-mono text-green-400 h-96 overflow-y-auto">
                                                @for (event of filterStepFunctionEvents(logs.stepFunctionsHistory); track $index) {
                                                    <div class="mb-3 border-b border-gray-700 pb-2 cursor-pointer hover:bg-gray-800 p-2 rounded" (click)="toggleStepFunctionEvent($index)">
                                                        <div class="flex justify-between">
                                                            <div>
                                                                <span class="text-yellow-400">[{{ event.timestamp }}]</span>
                                                                <span class="text-cyan-400 ml-2">{{ event.type }}</span>
                                                                @if (event.stateEnteredEventDetails) {
                                                                    <span class="text-white ml-2">→ {{ event.stateEnteredEventDetails.name }}</span>
                                                                }
                                                            </div>
                                                            <span class="text-gray-500 text-xs">
                                                                {{ isStepFunctionEventExpanded($index) ? '▼ Collapse' : '▶ Expand' }}
                                                            </span>
                                                        </div>

                                                        @if (isStepFunctionEventExpanded($index)) {
                                                            @if (event.stateEnteredEventDetails?.input) {
                                                                <div class="text-gray-400 ml-4 mt-2 whitespace-pre-wrap break-words">
                                                                    <span class="text-blue-400">Input:</span>
                                                                    <pre class="mt-1 text-xs">{{ formatJson(event.stateEnteredEventDetails.input, 200, true) }}</pre>
                                                                </div>
                                                            }

                                                            @if (event.stateExitedEventDetails?.output) {
                                                                <div class="text-gray-400 ml-4 mt-2 whitespace-pre-wrap break-words">
                                                                    <span class="text-green-400">Output:</span>
                                                                    <pre class="mt-1 text-xs">{{ formatJson(event.stateExitedEventDetails.output, 200, true) }}</pre>
                                                                </div>
                                                            }

                                                            @if (event.lambdaFunctionScheduledEventDetails) {
                                                                <div class="text-purple-400 ml-4 mt-2">
                                                                    Lambda: {{ event.lambdaFunctionScheduledEventDetails.resource }}
                                                                </div>
                                                            }

                                                            @if (event.lambdaFunctionSucceededEventDetails?.output) {
                                                                <div class="text-gray-400 ml-4 mt-2 whitespace-pre-wrap break-words">
                                                                    <span class="text-green-400">Lambda Output:</span>
                                                                    <pre class="mt-1 text-xs">{{ formatJson(event.lambdaFunctionSucceededEventDetails.output, 200, true) }}</pre>
                                                                </div>
                                                            }

                                                            @if (event.lambdaFunctionFailedEventDetails) {
                                                                <div class="text-red-400 ml-4 mt-2">
                                                                    Lambda Error: {{ event.lambdaFunctionFailedEventDetails.error }}
                                                                    <br />
                                                                    Cause: {{ event.lambdaFunctionFailedEventDetails.cause }}
                                                                </div>
                                                            }

                                                            @if (event.executionFailedEventDetails) {
                                                                <div class="text-red-400 ml-4 mt-2">
                                                                    Error: {{ event.executionFailedEventDetails.error }}
                                                                    <br />
                                                                    Cause: {{ event.executionFailedEventDetails.cause }}
                                                                </div>
                                                            }

                                                            @if (event.executionSucceededEventDetails?.output) {
                                                                <div class="text-gray-400 ml-4 mt-2 whitespace-pre-wrap break-words">
                                                                    <span class="text-green-400">Final Output:</span>
                                                                    <pre class="mt-1 text-xs">{{ formatJson(event.executionSucceededEventDetails.output, 200, true) }}</pre>
                                                                </div>
                                                            }
                                                        }
                                                    </div>
                                                }
                                            </div>
                                        </div>
                                    }

                                    <!-- Lambda Logs -->
                                    @if (logs.lambdaLogs && logs.lambdaLogs.length > 0) {
                                        <div class="mt-6">
                                            <div class="flex justify-between items-center mb-2">
                                                <h4 class="text-sm font-semibold text-gray-700">Lambda CloudWatch Logs</h4>
                                                <input
                                                    type="text"
                                                    placeholder="Search logs..."
                                                    [(ngModel)]="lambdaSearchTerm"
                                                    class="px-3 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                    style="width: 200px"
                                                />
                                            </div>
                                            <div class="p-4 bg-gray-900 rounded text-xs font-mono text-green-400 h-64 overflow-y-auto">
                                                @for (log of filterLambdaLogs(logs.lambdaLogs); track $index) {
                                                    <div class="mb-2 cursor-pointer hover:bg-gray-800 p-2 rounded" (click)="toggleLambdaLog($index)">
                                                        <div class="flex justify-between">
                                                            <div>
                                                                <span class="text-yellow-400">[{{ log.timestamp }}]</span>
                                                                <span class="text-gray-400 ml-2">[{{ log.logStreamName }}]</span>
                                                            </div>
                                                            <span class="text-gray-500 text-xs">
                                                                {{ isLambdaLogExpanded($index) ? '▼' : '▶' }}
                                                            </span>
                                                        </div>
                                                        @if (isLambdaLogExpanded($index)) {
                                                            <div class="text-white ml-4 mt-1 whitespace-pre-wrap break-words">{{ log.message }}</div>
                                                        } @else {
                                                            <div class="text-white ml-4 whitespace-nowrap overflow-hidden text-ellipsis">
                                                                {{ log.message.length > 100 ? log.message.substring(0, 100) + '...' : log.message }}
                                                            </div>
                                                        }
                                                    </div>
                                                }
                                            </div>
                                        </div>
                                    }
                                }
                            </div>
                        </div>
                    </p-tabPanel>
                </p-tabView>
            }
        </p-dialog>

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
    private productService = inject(ProductService);
    private mlJobStatusService = inject(MLJobStatusService);
    private messageService = inject(MessageService);
    private http = inject(HttpClient);
    private fb = inject(FormBuilder);
    private readonly apiUrl = APP_CONFIG.apiUrl;

    jobs = signal<ProcessingJob[]>([]);
    filteredJobs = signal<ProcessingJob[]>([]);
    loading = signal(false);
    cancellingDocumentId = signal<string | null>(null);
    selectedJob = signal<ProcessingJob | null>(null);
    showDetailsDialog = signal(false);
    jobLogs = signal<any>(null);
    loadingLogs = signal(false);
    activeTabIndex = signal(0);
    sfnSearchTerm = signal('');
    lambdaSearchTerm = signal('');
    expandedStepFunctionEvents = signal<Set<number>>(new Set());
    expandedLambdaLogs = signal<Set<number>>(new Set());
    filterForm: FormGroup;

    documentTypeOptions = [
        { label: 'MPD Document', value: 'MPD' },
        { label: 'Certificate of Analysis', value: 'CERTIFICATEOFANALYSIS' },
        { label: 'Certificate of Compliance', value: 'CERTIFICATEOFCOMPLIANCE' },
        { label: 'Certificate of Conformance', value: 'CERTIFICATEOFCONFORMANCE' },
        { label: 'Certificate Of Manufacture', value: 'CERTIFICATEOFMANUFACTURE' },
        { label: 'Batch Certificate', value: 'BATCHCERTIFICATE' },
        { label: 'Receiving Inspection', value: 'RECEIVINGINSPECTIONFORM' },
        { label: 'Physical Inspection', value: 'PHYSICALINSPECTIONPHOTO' },
        { label: 'Physical Inspection Checklist', value: 'PHYSICALINSPECTIONCHECKLIST' },
        { label: 'Batch Record', value: 'EXECUTEDBATCHRECORD' },
        { label: 'Health Group', value: 'HEALTHGROUPRELEASELETTER' },
    ];

    statusOptions = [
        { label: 'Completed', value: 'completed' },
        { label: 'Processing', value: 'processing' },
        { label: 'Pending', value: 'pending' },
        { label: 'Failed', value: 'failed' },
        { label: 'Cancelled', value: 'cancelled' },
    ];

    sourceOptions = [
        { label: 'MPD', value: 'MPD' },
        { label: 'Shipment', value: 'Shipment' },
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
        const dateRange = this.filterForm.value.dateRange as Date[] | null;

        // Determine date range for chart
        let startDate: Date;
        let endDate: Date;

        if (dateRange && dateRange.length === 2 && dateRange[0] && dateRange[1]) {
            startDate = new Date(dateRange[0]);
            endDate = new Date(dateRange[1]);
        } else {
            // Default: last 7 days
            endDate = new Date();
            startDate = new Date();
            startDate.setDate(startDate.getDate() - 7);
        }

        // Calculate day span
        const daySpan = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));

        // If span > 2 days, group by day. Otherwise, group by 4-hour intervals
        if (daySpan > 2) {
            // Group by day
            const dayCounts: Record<string, number> = {};
            const labels: string[] = [];

            // Generate all days in range
            const current = new Date(startDate);
            while (current <= endDate) {
                const label = current.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                labels.push(label);
                dayCounts[label] = 0;
                current.setDate(current.getDate() + 1);
            }

            // Count jobs per day
            jobs.forEach(j => {
                const date = new Date(j.createdAt);
                const label = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                if (dayCounts[label] !== undefined) {
                    dayCounts[label]++;
                }
            });

            return {
                labels,
                datasets: [{ label: 'Documents', data: labels.map(l => dayCounts[l]), borderColor: '#3b82f6', backgroundColor: 'rgba(59, 130, 246, 0.1)', tension: 0.3, fill: true }]
            };
        } else {
            // Group by 4-hour intervals
            const hourCounts: Record<string, number> = {};
            const hours: string[] = [];

            for (let i = 0; i <= 20; i += 4) {
                const h = i.toString().padStart(2, '0') + ':00';
                hours.push(h);
                hourCounts[h] = 0;
            }

            jobs.forEach(j => {
                const date = new Date(j.createdAt);
                const h = (Math.floor(date.getHours() / 4) * 4).toString().padStart(2, '0') + ':00';
                if (hourCounts[h] !== undefined) {
                    hourCounts[h]++;
                }
            });

            return {
                labels: hours,
                datasets: [{ label: 'Documents', data: hours.map(h => hourCounts[h]), borderColor: '#3b82f6', backgroundColor: 'rgba(59, 130, 246, 0.1)', tension: 0.3, fill: true }]
            };
        }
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
            source: [null],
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

        // Load both shipments and MPD documents in parallel
        forkJoin({
            shipments: this.reportsService.getShipmentStatusDashboard(),
            mpdDocuments: this.productService.getAllDocuments(),
        }).subscribe({
            next: ({ shipments, mpdDocuments }) => {
                const processingJobs: ProcessingJob[] = [];

                // Process shipment documents
                shipments.forEach((shipment) => {
                    // Use real document data from backend if available
                    if (shipment.documents && shipment.documents.length > 0) {
                        shipment.documents.forEach((doc: any) => {
                            let status: 'completed' | 'processing' | 'pending' | 'failed' | 'cancelled' = 'pending';
                            if (doc.parseStatus === 'Parsed' || doc.mlJobStatus === 'COMPLETED') {
                                status = 'completed';
                            } else if (doc.parseStatus === 'Parsing' || doc.mlJobStatus === 'RUNNING') {
                                status = 'processing';
                            } else if (doc.parseStatus === 'Cancelled' || doc.mlJobStatus === 'CANCELLED') {
                                status = 'cancelled';
                            } else if (doc.parseStatus === 'Failed' || doc.mlJobStatus === 'FAILED') {
                                status = 'failed';
                            } else if (doc.parseStatus === 'Pending' || doc.mlJobStatus === 'PENDING') {
                                status = 'pending';
                            }

                            // Convert confidence from 0-1 range to 0-100 percentage
                            const confidencePercent = doc.confidence ? Math.round(doc.confidence * 100) : null;

                            processingJobs.push({
                                id: doc.id,
                                documentType: doc.type.toUpperCase(),
                                shipmentRef: shipment.shipmentRef || shipment.id,
                                shipmentId: shipment.id,
                                status,
                                confidence: confidencePercent,
                                processingTime: doc.processingTimeSeconds,
                                createdAt: doc.uploadedAt || shipment.createdAt,
                                completedAt: doc.parsedAt,
                                errorMessage: doc.mlErrorMessage || null,
                                source: 'Shipment',
                                mlJobStatus: doc.mlJobStatus,
                                mlJobId: doc.mlJobId,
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
                                    source: 'Shipment',
                                });
                            }
                        });
                    }
                });

                // Process MPD documents
                mpdDocuments.forEach((doc: any) => {
                    // Determine status based on parseStatus and mlJobStatus
                    let status: 'completed' | 'processing' | 'pending' | 'failed' | 'cancelled' = 'pending';
                    if (doc.parseStatus === 'Parsed' || doc.mlJobStatus === 'COMPLETED') {
                        status = 'completed';
                    } else if (doc.parseStatus === 'Parsing' || doc.mlJobStatus === 'RUNNING') {
                        status = 'processing';
                    } else if (doc.parseStatus === 'Cancelled' || doc.mlJobStatus === 'CANCELLED') {
                        status = 'cancelled';
                    } else if (doc.parseStatus === 'Failed' || doc.mlJobStatus === 'FAILED') {
                        status = 'failed';
                    } else if (doc.parseStatus === 'Pending' || doc.mlJobStatus === 'PENDING') {
                        status = 'pending';
                    }

                    // Convert confidence from 0-1 range to 0-100 percentage
                    const confidencePercent = doc.confidence ? Math.round(doc.confidence * 100) : null;

                    // Calculate processing time if available
                    let processingTime: number | null = null;
                    if (doc.mlProcessingStartedAt && doc.mlProcessingCompletedAt) {
                        const start = new Date(doc.mlProcessingStartedAt).getTime();
                        const end = new Date(doc.mlProcessingCompletedAt).getTime();
                        processingTime = Math.round((end - start) / 1000);
                    }

                    processingJobs.push({
                        id: doc.id,
                        documentType: 'MPD',
                        shipmentRef: doc.filename || 'MPD Document',
                        status,
                        confidence: confidencePercent,
                        processingTime,
                        createdAt: doc.uploadedAt || doc.createdAt,
                        completedAt: doc.mlProcessingCompletedAt || doc.parsedAt,
                        errorMessage: doc.mlErrorMessage || null,
                        source: 'MPD',
                        filename: doc.filename,
                        mlJobStatus: doc.mlJobStatus,
                        mlJobId: doc.mlJobId,
                    });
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
        const { source, documentType, status, dateRange } = this.filterForm.value;
        let filtered = [...this.jobs()];

        if (source) {
            filtered = filtered.filter((j) => j.source === source);
        }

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
            'MPD': 'MPD Document',
            'MASTERPRO DUCTDATABASE': 'MPD Document',
            'FAB_COA': 'Certificate of Analysis',
            'CERTIFICATEOFANALYSIS': 'Certificate of Analysis',
            'FAB_COC': 'Certificate of Compliance',
            'CERTIFICATEOFCOMPLIANCE': 'Certificate of Compliance',
            'CERTIFICATEOFCONFORMANCE': 'Certificate of Conformance',
            'FAB_COM': 'Certificate of Manufacture',
            'CERTIFICATEOFMANUFACTURE': 'Certificate of Manufacture',
            'BATCH_CERTIFICATE': 'Batch Certificate',
            'BATCHCERTIFICATE': 'Batch Certificate',
            'EXECUTED_BATCH_RECORD': 'Batch Record',
            'EXECUTEDBATCHRECORD': 'Batch Record',
            'HEALTHGROUPRELEASELETTER': 'Health Group',
            'RECEIVINGINSPECTIONFORM': 'Receiving Inspection',
            'PHYSICALINSPECTIONPHOTO': 'Physical Inspection',
            'PHYSICALINSPECTIONCHECKLIST': 'Physical Inspection Checklist',
        };
        return typeMap[type] || type;
    }

    getStatusSeverity(status: string): 'success' | 'info' | 'warning' | 'danger' | 'secondary' | 'contrast' {
        switch (status) {
            case 'completed': return 'success';
            case 'processing': return 'info';
            case 'pending': return 'warning';
            case 'failed': return 'danger';
            case 'cancelled': return 'secondary';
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
        const headers = ['Submitted', 'Source', 'Document Type', 'Reference', 'Status', 'Confidence', 'Processing Time'];
        const rows = jobs.map((j) => [
            this.formatDateTime(j.createdAt),
            j.source,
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

    canCancelJob(job: ProcessingJob): boolean {
        return job.status === 'processing' || job.status === 'pending';
    }

    viewJobDetails(job: ProcessingJob): void {
        this.selectedJob.set(job);
        this.activeTabIndex.set(0);
        this.jobLogs.set(null);
        this.sfnSearchTerm.set('');
        this.lambdaSearchTerm.set('');
        this.expandedStepFunctionEvents.set(new Set());
        this.expandedLambdaLogs.set(new Set());
        this.showDetailsDialog.set(true);

        // Fetch logs if job has ML Job ID
        if (job.mlJobId) {
            this.fetchJobLogs(job.mlJobId, job.source);
        }
    }

    closeDetailsDialog(): void {
        this.showDetailsDialog.set(false);
        this.selectedJob.set(null);
        this.jobLogs.set(null);
        this.activeTabIndex.set(0);
    }

    formatJson(jsonString: string, truncateLength = 200, isExpanded = false): string {
        if (!jsonString) return '';

        try {
            const obj = typeof jsonString === 'string' ? JSON.parse(jsonString) : jsonString;
            const formatted = JSON.stringify(obj, null, 2);

            // If expanded, show full content
            if (isExpanded) {
                return formatted;
            }

            // Otherwise truncate
            if (formatted.length > truncateLength) {
                return formatted.substring(0, truncateLength) + '...';
            }

            return formatted;
        } catch {
            // If not valid JSON, just return the string
            if (isExpanded) {
                return jsonString;
            }

            return jsonString.length > truncateLength
                ? jsonString.substring(0, truncateLength) + '...'
                : jsonString;
        }
    }

    toggleStepFunctionEvent(index: number): void {
        const expanded = new Set(this.expandedStepFunctionEvents());
        if (expanded.has(index)) {
            expanded.delete(index);
        } else {
            expanded.add(index);
        }
        this.expandedStepFunctionEvents.set(expanded);
    }

    toggleLambdaLog(index: number): void {
        const expanded = new Set(this.expandedLambdaLogs());
        if (expanded.has(index)) {
            expanded.delete(index);
        } else {
            expanded.add(index);
        }
        this.expandedLambdaLogs.set(expanded);
    }

    isStepFunctionEventExpanded(index: number): boolean {
        return this.expandedStepFunctionEvents().has(index);
    }

    isLambdaLogExpanded(index: number): boolean {
        return this.expandedLambdaLogs().has(index);
    }

    filterStepFunctionEvents(events: any[]): any[] {
        const searchTerm = this.sfnSearchTerm().toLowerCase();
        if (!searchTerm) return events;

        return events.filter(event => {
            const searchableText = JSON.stringify(event).toLowerCase();
            return searchableText.includes(searchTerm);
        });
    }

    filterLambdaLogs(logs: any[]): any[] {
        const searchTerm = this.lambdaSearchTerm().toLowerCase();
        if (!searchTerm) return logs;

        return logs.filter(log => {
            const searchableText = (log.message + ' ' + log.logStreamName).toLowerCase();
            return searchableText.includes(searchTerm);
        });
    }

    fetchJobLogs(mlJobId: string, source: 'MPD' | 'Shipment'): void {
        this.loadingLogs.set(true);
        const entityType = source === 'MPD' ? 'MPD' : 'CIR';

        const params = new HttpParams().set('entityType', entityType);

        console.log(`[JobLogs] Fetching logs for job ${mlJobId} (${entityType})`);

        this.http
            .get<any>(`${this.apiUrl}/job-logs/${mlJobId}`, { params, withCredentials: true })
            .subscribe({
                next: (response) => {
                    console.log(`[JobLogs] Received logs:`, response);
                    // Handle both direct response and wrapped response
                    const logs = response.data || response;
                    this.jobLogs.set(logs);
                    this.loadingLogs.set(false);
                },
                error: (error) => {
                    console.error('[JobLogs] Error fetching job logs:', error);
                    console.error('[JobLogs] Error details:', {
                        status: error.status,
                        statusText: error.statusText,
                        message: error?.error?.message,
                        url: error.url
                    });
                    this.jobLogs.set({
                        stepFunctionsHistory: [],
                        lambdaLogs: [
                            {
                                timestamp: new Date().toISOString(),
                                message: `Error fetching logs: ${error?.error?.message || error.message || 'Unknown error'}`,
                                logStreamName: 'error',
                            },
                        ],
                        summary: {
                            executionStatus: 'ERROR',
                            startTime: null,
                            endTime: null,
                            duration: null,
                            stateTransitions: 0,
                            logEventsCount: 0,
                        },
                    });
                    this.loadingLogs.set(false);
                },
            });
    }

    cancelJob(job: ProcessingJob): void {
        this.cancellingDocumentId.set(job.id);
        const entityType = job.source === 'MPD' ? 'MPD' : 'CIR';

        this.mlJobStatusService.cancelMLJob(job.id, entityType).subscribe({
            next: () => {
                this.cancellingDocumentId.set(null);
                this.messageService.add({
                    severity: 'success',
                    summary: 'Cancelled',
                    detail: 'Document processing cancelled successfully',
                    life: 3000,
                });

                // Update the job status locally
                const currentJobs = this.jobs();
                const updatedJobs = currentJobs.map(j =>
                    j.id === job.id ? { ...j, status: 'cancelled' as const, mlJobStatus: 'CANCELLED' } : j
                );
                this.jobs.set(updatedJobs);
                this.applyFilters();
            },
            error: (error) => {
                this.cancellingDocumentId.set(null);
                this.messageService.add({
                    severity: 'error',
                    summary: 'Cancel Failed',
                    detail: error?.error?.message || 'Failed to cancel document processing',
                    life: 5000,
                });
                console.error('Error cancelling document:', error);
            }
        });
    }
}


