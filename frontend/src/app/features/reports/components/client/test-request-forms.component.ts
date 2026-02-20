import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormBuilder, FormGroup, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { DropdownModule } from 'primeng/dropdown';
import { ToastModule } from 'primeng/toast';
import { TagModule } from 'primeng/tag';
import { DialogModule } from 'primeng/dialog';
import { TooltipModule } from 'primeng/tooltip';
import { CheckboxModule } from 'primeng/checkbox';
import { ChartModule } from 'primeng/chart';
import { HeaderComponent } from '@/app/shared/components';
import { ReportsService, OrganizationService } from '@/app/core/services';
import { TESTER_ORGANIZATION_TYPES } from '@qc/shared';

interface TestRequestForm {
    id: string;
    formNumber: string;
    shipmentRef: string;
    productName: string;
    productId: string;
    testingLab: string;
    testingLabId: string;
    testTypes: string[];
    priority: 'standard' | 'rush' | 'urgent';
    status: 'generated' | 'submitted' | 'in_progress' | 'completed';
    submittedAt: string | null;
    dueDate: string | null;
    generatedAt: string;
}

@Component({
    selector: 'qc-test-request-forms',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        FormsModule,
        RouterLink,
        ButtonModule,
        TableModule,
        InputTextModule,
        DropdownModule,
        ToastModule,
        TagModule,
        DialogModule,
        TooltipModule,
        CheckboxModule,
        ChartModule,
        HeaderComponent,
    ],
    providers: [MessageService],
    template: `
        <qc-header title="Test Request Forms">
            <div class="flex gap-4">
                <p-button
                    label="Export CSV"
                    icon="pi pi-download"
                    severity="secondary"
                    variant="outlined"
                    (click)="exportToCsv()"
                    [disabled]="loading() || filteredForms().length === 0"
                />
                <p-button
                    label="New Request"
                    icon="pi pi-plus"
                    severity="primary"
                    (click)="showNewRequestDialog = true"
                />
            </div>
        </qc-header>

        <div class="p-10">
            <!-- Summary Cards -->
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Total Requests</p>
                            <p class="text-2xl font-bold text-gray-800">{{ totalForms() }}</p>
                        </div>
                        <div class="p-3 bg-blue-50 rounded-lg">
                            <i class="pi pi-file text-blue-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Pending</p>
                            <p class="text-2xl font-bold text-amber-600">{{ pendingForms() }}</p>
                        </div>
                        <div class="p-3 bg-amber-50 rounded-lg">
                            <i class="pi pi-clock text-amber-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">In Progress</p>
                            <p class="text-2xl font-bold text-blue-600">{{ inProgressForms() }}</p>
                        </div>
                        <div class="p-3 bg-blue-50 rounded-lg">
                            <i class="pi pi-spinner text-blue-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Completed</p>
                            <p class="text-2xl font-bold text-emerald-600">{{ completedForms() }}</p>
                        </div>
                        <div class="p-3 bg-emerald-50 rounded-lg">
                            <i class="pi pi-check-circle text-emerald-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Rush/Urgent</p>
                            <p class="text-2xl font-bold text-red-600">{{ urgentForms() }}</p>
                        </div>
                        <div class="p-3 bg-red-50 rounded-lg">
                            <i class="pi pi-exclamation-triangle text-red-600 text-xl"></i>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Charts Section -->
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">Requests by Status</h3>
                    <div style="height: 280px">
                        <p-chart type="doughnut" [data]="statusChart()" [options]="pieChartOptions" />
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">Priority Distribution</h3>
                    <div style="height: 280px">
                        <p-chart type="bar" [data]="priorityChart()" [options]="barChartOptions" />
                    </div>
                </div>
            </div>

            <!-- Main Table -->
            <div class="border border-neutral-150 rounded-lg overflow-hidden shadow-qc bg-white">
                <div class="p-6">
                    <!-- Filters -->
                    <form [formGroup]="filterForm" class="mb-6">
                        <div class="grid grid-cols-1 md:grid-cols-5 gap-4">
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Search</label>
                                <input
                                    type="text"
                                    pInputText
                                    placeholder="Search..."
                                    class="w-full"
                                    formControlName="searchTerm"
                                />
                            </div>
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Testing Lab</label>
                                <p-dropdown
                                    [options]="labOptions()"
                                    formControlName="testingLab"
                                    placeholder="All labs"
                                    [showClear]="true"
                                    styleClass="w-full"
                                />
                            </div>
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Priority</label>
                                <p-dropdown
                                    [options]="priorityOptions"
                                    formControlName="priority"
                                    placeholder="All priorities"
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
                        [value]="filteredForms()"
                        [paginator]="true"
                        [rows]="20"
                        [rowsPerPageOptions]="[20, 50, 100]"
                        [showCurrentPageReport]="true"
                        currentPageReportTemplate="Showing {first} to {last} of {totalRecords} requests"
                        styleClass="p-datatable-sm"
                        responsiveLayout="scroll"
                        [loading]="loading()"
                        [sortField]="'generatedAt'"
                        [sortOrder]="-1"
                    >
                        <ng-template pTemplate="header">
                            <tr>
                                <th pSortableColumn="formNumber" style="width: 140px">
                                    Form # <p-sortIcon field="formNumber" />
                                </th>
                                <th>Product</th>
                                <th style="width: 150px">Testing Lab</th>
                                <th style="width: 160px">Test Types</th>
                                <th style="width: 90px">Priority</th>
                                <th style="width: 110px">Status</th>
                                <th pSortableColumn="dueDate" style="width: 110px">
                                    Due Date <p-sortIcon field="dueDate" />
                                </th>
                                <th style="width: 100px">Actions</th>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="body" let-form>
                            <tr [ngClass]="{'bg-red-50': isOverdue(form)}">
                                <td>
                                    <span class="font-mono font-medium text-sm">{{ form.formNumber }}</span>
                                </td>
                                <td>
                                    <div>
                                        <a
                                            [routerLink]="['/products', form.productId]"
                                            class="text-blue-600 hover:underline text-sm"
                                        >
                                            {{ form.productName }}
                                        </a>
                                        <span class="block text-xs text-gray-400">{{ form.shipmentRef }}</span>
                                    </div>
                                </td>
                                <td>
                                    <a
                                        [routerLink]="['/organizations', form.testingLabId]"
                                        class="text-sm text-gray-700 hover:text-blue-600"
                                    >
                                        {{ form.testingLab }}
                                    </a>
                                </td>
                                <td>
                                    <div class="flex flex-wrap gap-1">
                                        @for (test of form.testTypes.slice(0, 2); track test) {
                                            <span class="px-1.5 py-0.5 bg-blue-50 text-blue-700 text-xs rounded">
                                                {{ test }}
                                            </span>
                                        }
                                        @if (form.testTypes.length > 2) {
                                            <span class="px-1.5 py-0.5 bg-gray-100 text-gray-600 text-xs rounded">
                                                +{{ form.testTypes.length - 2 }}
                                            </span>
                                        }
                                    </div>
                                </td>
                                <td>
                                    <p-tag
                                        [value]="form.priority"
                                        [severity]="getPrioritySeverity(form.priority)"
                                        styleClass="text-xs capitalize"
                                    />
                                </td>
                                <td>
                                    <p-tag
                                        [value]="formatStatus(form.status)"
                                        [severity]="getStatusSeverity(form.status)"
                                        styleClass="text-xs"
                                    />
                                </td>
                                <td>
                                    @if (form.dueDate) {
                                        <span 
                                            class="text-sm"
                                            [ngClass]="{
                                                'text-red-600 font-medium': isOverdue(form),
                                                'text-amber-600': isDueSoon(form),
                                                'text-gray-600': !isOverdue(form) && !isDueSoon(form)
                                            }"
                                        >
                                            {{ formatDate(form.dueDate) }}
                                        </span>
                                    } @else {
                                        <span class="text-gray-400">—</span>
                                    }
                                </td>
                                <td>
                                    <div class="flex gap-1">
                                        <p-button
                                            icon="pi pi-eye"
                                            severity="secondary"
                                            variant="text"
                                            size="small"
                                            pTooltip="View Form"
                                        />
                                        <p-button
                                            icon="pi pi-file-pdf"
                                            severity="danger"
                                            variant="text"
                                            size="small"
                                            pTooltip="Download PDF"
                                            (click)="downloadPdf(form)"
                                        />
                                    </div>
                                </td>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="emptymessage">
                            <tr>
                                <td colspan="8" class="text-center py-12">
                                    <div class="text-gray-500">
                                        <i class="pi pi-flask text-4xl mb-3 block"></i>
                                        <p class="text-lg font-medium">No test request forms found</p>
                                        <p class="text-sm mt-1">Try adjusting your filters or create a new request</p>
                                    </div>
                                </td>
                            </tr>
                        </ng-template>
                    </p-table>
                </div>
            </div>
        </div>

        <!-- New Request Dialog -->
        <p-dialog
            header="New Test Request Form"
            [(visible)]="showNewRequestDialog"
            [modal]="true"
            [style]="{ width: '600px' }"
        >
            <div class="space-y-4">
                <div>
                    <label class="text-sm text-gray-600 block mb-1">Select Shipment</label>
                    <p-dropdown
                        [options]="shipmentOptions()"
                        [(ngModel)]="newRequest.shipmentId"
                        placeholder="Select a shipment"
                        [filter]="true"
                        filterBy="label"
                        styleClass="w-full"
                    />
                </div>
                <div>
                    <label class="text-sm text-gray-600 block mb-1">Testing Laboratory</label>
                    <p-dropdown
                        [options]="labOptions()"
                        [(ngModel)]="newRequest.testingLabId"
                        placeholder="Select a lab"
                        [filter]="true"
                        filterBy="label"
                        styleClass="w-full"
                    />
                </div>
                <div>
                    <label class="text-sm text-gray-600 block mb-1">Test Types</label>
                    <div class="grid grid-cols-2 gap-2 p-3 border border-neutral-150 rounded-lg">
                        @for (testType of availableTestTypes; track testType.value) {
                            <div class="flex items-center gap-2">
                                <p-checkbox
                                    [inputId]="testType.value"
                                    [value]="testType.value"
                                    [(ngModel)]="newRequest.testTypes"
                                />
                                <label [for]="testType.value" class="text-sm">{{ testType.label }}</label>
                            </div>
                        }
                    </div>
                </div>
                <div>
                    <label class="text-sm text-gray-600 block mb-1">Priority</label>
                    <p-dropdown
                        [options]="priorityOptions"
                        [(ngModel)]="newRequest.priority"
                        placeholder="Select priority"
                        styleClass="w-full"
                    />
                </div>
            </div>
            <ng-template pTemplate="footer">
                <p-button
                    label="Cancel"
                    severity="secondary"
                    variant="text"
                    (click)="showNewRequestDialog = false"
                />
                <p-button
                    label="Generate Form"
                    icon="pi pi-check"
                    (click)="generateForm()"
                    [disabled]="!newRequest.shipmentId || !newRequest.testingLabId || newRequest.testTypes.length === 0"
                />
            </ng-template>
        </p-dialog>

        <p-toast position="bottom-right" />
    `,
})
export class TestRequestFormsComponent implements OnInit {
    private reportsService = inject(ReportsService);
    private organizationService = inject(OrganizationService);
    private messageService = inject(MessageService);
    private fb = inject(FormBuilder);

    forms = signal<TestRequestForm[]>([]);
    filteredForms = signal<TestRequestForm[]>([]);
    loading = signal(false);
    filterForm: FormGroup;
    showNewRequestDialog = false;
    
    newRequest = {
        shipmentId: null as string | null,
        testingLabId: null as string | null,
        testTypes: [] as string[],
        priority: 'standard' as string,
    };

    priorityOptions = [
        { label: 'Standard', value: 'standard' },
        { label: 'Rush', value: 'rush' },
        { label: 'Urgent', value: 'urgent' },
    ];

    statusOptions = [
        { label: 'Generated', value: 'generated' },
        { label: 'Submitted', value: 'submitted' },
        { label: 'In Progress', value: 'in_progress' },
        { label: 'Completed', value: 'completed' },
    ];

    availableTestTypes = [
        { label: 'Identity', value: 'identity' },
        { label: 'Potency', value: 'potency' },
        { label: 'Purity', value: 'purity' },
        { label: 'Sterility', value: 'sterility' },
        { label: 'Endotoxin', value: 'endotoxin' },
        { label: 'Dissolution', value: 'dissolution' },
        { label: 'Content Uniformity', value: 'content_uniformity' },
        { label: 'Stability', value: 'stability' },
    ];

    shipmentOptions = signal<{ label: string; value: string }[]>([]);
    labOptions = signal<{ label: string; value: string }[]>([]);

    totalForms = computed(() => this.filteredForms().length);
    pendingForms = computed(() => this.filteredForms().filter((f) => f.status === 'generated' || f.status === 'submitted').length);
    inProgressForms = computed(() => this.filteredForms().filter((f) => f.status === 'in_progress').length);
    completedForms = computed(() => this.filteredForms().filter((f) => f.status === 'completed').length);
    urgentForms = computed(() => this.filteredForms().filter((f) => f.priority === 'rush' || f.priority === 'urgent').length);

    // Chart data
    statusChart = computed(() => {
        const forms = this.filteredForms();
        const generated = forms.filter(f => f.status === 'generated').length;
        const submitted = forms.filter(f => f.status === 'submitted').length;
        const inProgress = forms.filter(f => f.status === 'in_progress').length;
        const completed = forms.filter(f => f.status === 'completed').length;
        return { labels: ['Generated', 'Submitted', 'In Progress', 'Completed'], datasets: [{ data: [generated, submitted, inProgress, completed], backgroundColor: ['#6b7280', '#3b82f6', '#f59e0b', '#22c55e'], borderWidth: 0 }] };
    });

    priorityChart = computed(() => {
        const forms = this.filteredForms();
        const standard = forms.filter(f => f.priority === 'standard').length;
        const rush = forms.filter(f => f.priority === 'rush').length;
        const urgent = forms.filter(f => f.priority === 'urgent').length;
        return { labels: ['Standard', 'Rush', 'Urgent'], datasets: [{ label: 'Forms', data: [standard, rush, urgent], backgroundColor: ['#22c55e', '#f59e0b', '#ef4444'], borderRadius: 6 }] };
    });

    pieChartOptions = { responsive: true, maintainAspectRatio: false, cutout: '60%', plugins: { legend: { position: 'right' as const, labels: { usePointStyle: true, padding: 16 } } } };
    barChartOptions = { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 }, grid: { color: '#f3f4f6' } }, x: { grid: { display: false } } } };

    constructor() {
        this.filterForm = this.fb.group({
            searchTerm: [''],
            testingLab: [null],
            priority: [null],
            status: [null],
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

        // Load shipments and organizations
        this.reportsService.getShipmentStatusDashboard().subscribe({
            next: (shipments) => {
                this.shipmentOptions.set(
                    shipments.map((s) => ({ 
                        label: `${s.shipmentRef || s.id} - ${s.productNameAndSize || 'Unknown'}`, 
                        value: s.id 
                    }))
                );

                // Load organizations to get testing labs
                this.organizationService.getAllOrganizations().subscribe({
                    next: (organizations) => {
                        const testerOrgs = organizations.filter((org) =>
                            (TESTER_ORGANIZATION_TYPES as readonly string[]).includes(org.organizationType)
                        );
                        this.labOptions.set(
                            testerOrgs.map((org) => ({ label: org.organizationName, value: org.id }))
                        );

                        // Generate test request forms
                        const testForms: TestRequestForm[] = shipments.slice(0, 25).map((shipment, index) => {
                            const lab = testerOrgs[Math.floor(Math.random() * testerOrgs.length)] || { id: '', organizationName: 'Unknown Lab' };
                            const numTests = Math.floor(Math.random() * 4) + 1;
                            const testTypes = this.availableTestTypes
                                .sort(() => Math.random() - 0.5)
                                .slice(0, numTests)
                                .map((t) => t.label);

                            return {
                                id: `trf-${index + 1}`,
                                formNumber: `TRF-${new Date().getFullYear()}-${String(index + 1).padStart(4, '0')}`,
                                shipmentRef: shipment.shipmentRef || shipment.id,
                                productName: shipment.productNameAndSize || 'Unknown Product',
                                productId: shipment.productId || '',
                                testingLab: lab.organizationName,
                                testingLabId: lab.id,
                                testTypes,
                                priority: ['standard', 'standard', 'standard', 'rush', 'urgent'][Math.floor(Math.random() * 5)] as 'standard' | 'rush' | 'urgent',
                                status: ['generated', 'submitted', 'in_progress', 'completed'][Math.floor(Math.random() * 4)] as 'generated' | 'submitted' | 'in_progress' | 'completed',
                                submittedAt: Math.random() > 0.3 ? new Date(Date.now() - Math.random() * 20 * 24 * 60 * 60 * 1000).toISOString() : null,
                                dueDate: new Date(Date.now() + (Math.random() - 0.3) * 14 * 24 * 60 * 60 * 1000).toISOString(),
                                generatedAt: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000).toISOString(),
                            };
                        });

                        this.forms.set(testForms);
                        this.applyFilters();
                        this.loading.set(false);
                    },
                    error: () => {
                        this.loading.set(false);
                    },
                });
            },
            error: (error) => {
                console.error('Error loading test request forms:', error);
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to load test request forms',
                });
                this.loading.set(false);
            },
        });
    }

    applyFilters(): void {
        const { searchTerm, testingLab, priority, status } = this.filterForm.value;
        let filtered = [...this.forms()];

        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            filtered = filtered.filter((f) =>
                f.formNumber.toLowerCase().includes(term) ||
                f.productName.toLowerCase().includes(term) ||
                f.testingLab.toLowerCase().includes(term)
            );
        }

        if (testingLab) {
            filtered = filtered.filter((f) => f.testingLabId === testingLab);
        }

        if (priority) {
            filtered = filtered.filter((f) => f.priority === priority);
        }

        if (status) {
            filtered = filtered.filter((f) => f.status === status);
        }

        this.filteredForms.set(filtered);
    }

    clearFilters(): void {
        this.filterForm.reset();
    }

    formatDate(date: string): string {
        return new Date(date).toLocaleDateString('en-CA');
    }

    formatStatus(status: string): string {
        const statusMap: Record<string, string> = {
            'generated': 'Generated',
            'submitted': 'Submitted',
            'in_progress': 'In Progress',
            'completed': 'Completed',
        };
        return statusMap[status] || status;
    }

    getPrioritySeverity(priority: string): 'success' | 'info' | 'warning' | 'danger' | 'secondary' {
        switch (priority) {
            case 'urgent': return 'danger';
            case 'rush': return 'warning';
            case 'standard': return 'secondary';
            default: return 'secondary';
        }
    }

    getStatusSeverity(status: string): 'success' | 'info' | 'warning' | 'danger' | 'secondary' {
        switch (status) {
            case 'completed': return 'success';
            case 'in_progress': return 'info';
            case 'submitted': return 'warning';
            case 'generated': return 'secondary';
            default: return 'secondary';
        }
    }

    isOverdue(form: TestRequestForm): boolean {
        if (!form.dueDate || form.status === 'completed') return false;
        return new Date(form.dueDate) < new Date();
    }

    isDueSoon(form: TestRequestForm): boolean {
        if (!form.dueDate || form.status === 'completed') return false;
        const dueDate = new Date(form.dueDate);
        const threeDaysFromNow = new Date();
        threeDaysFromNow.setDate(threeDaysFromNow.getDate() + 3);
        return dueDate > new Date() && dueDate <= threeDaysFromNow;
    }

    generateForm(): void {
        this.messageService.add({
            severity: 'success',
            summary: 'Form Generated',
            detail: 'Test request form has been generated',
        });
        this.showNewRequestDialog = false;
        this.newRequest = { shipmentId: null, testingLabId: null, testTypes: [], priority: 'standard' };
        this.loadData();
    }

    downloadPdf(form: TestRequestForm): void {
        this.messageService.add({
            severity: 'info',
            summary: 'Downloading',
            detail: `Downloading ${form.formNumber}.pdf...`,
        });
    }

    exportToCsv(): void {
        const forms = this.filteredForms();
        const headers = ['Form Number', 'Shipment Ref', 'Product', 'Testing Lab', 'Test Types', 'Priority', 'Status', 'Due Date', 'Generated At'];
        const rows = forms.map((f) => [
            f.formNumber,
            f.shipmentRef,
            f.productName,
            f.testingLab,
            f.testTypes.join('; '),
            f.priority,
            f.status,
            f.dueDate || '',
            this.formatDate(f.generatedAt),
        ]);

        const csvContent = [headers, ...rows]
            .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(','))
            .join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `test-request-forms-${new Date().toISOString().slice(0, 10)}.csv`;
        link.click();
        window.URL.revokeObjectURL(url);

        this.messageService.add({
            severity: 'success',
            summary: 'Export Complete',
            detail: `Exported ${forms.length} forms`,
        });
    }
}

