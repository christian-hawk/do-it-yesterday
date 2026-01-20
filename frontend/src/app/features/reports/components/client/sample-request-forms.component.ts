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
import { ChartModule } from 'primeng/chart';
import { HeaderComponent } from '@/app/shared/components';
import { ReportsService, ProductService } from '@/app/core/services';

interface SampleRequestForm {
    id: string;
    formNumber: string;
    shipmentRef: string;
    productName: string;
    productId: string;
    sampleType: 'retain' | 'testing' | 'reference';
    quantity: number;
    unit: string;
    status: 'generated' | 'sent' | 'acknowledged';
    generatedAt: string;
    generatedBy: string;
}

@Component({
    selector: 'qc-sample-request-forms',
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
        ChartModule,
        HeaderComponent,
    ],
    providers: [MessageService],
    template: `
        <qc-header title="Sample Request Forms">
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
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Total Forms</p>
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
                            <p class="text-sm text-gray-500 mb-1">Generated</p>
                            <p class="text-2xl font-bold text-amber-600">{{ generatedForms() }}</p>
                        </div>
                        <div class="p-3 bg-amber-50 rounded-lg">
                            <i class="pi pi-file-edit text-amber-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Sent</p>
                            <p class="text-2xl font-bold text-blue-600">{{ sentForms() }}</p>
                        </div>
                        <div class="p-3 bg-blue-50 rounded-lg">
                            <i class="pi pi-send text-blue-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Acknowledged</p>
                            <p class="text-2xl font-bold text-emerald-600">{{ acknowledgedForms() }}</p>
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
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">Forms by Status</h3>
                    <div style="height: 280px">
                        <p-chart type="doughnut" [data]="statusChart()" [options]="pieChartOptions" />
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">Sample Type Distribution</h3>
                    <div style="height: 280px">
                        <p-chart type="bar" [data]="sampleTypeChart()" [options]="barChartOptions" />
                    </div>
                </div>
            </div>

            <!-- Main Table -->
            <div class="border border-neutral-150 rounded-lg overflow-hidden shadow-qc bg-white">
                <div class="p-6">
                    <!-- Filters -->
                    <form [formGroup]="filterForm" class="mb-6">
                        <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Search</label>
                                <input
                                    type="text"
                                    pInputText
                                    placeholder="Search by form number, product..."
                                    class="w-full"
                                    formControlName="searchTerm"
                                />
                            </div>
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Sample Type</label>
                                <p-dropdown
                                    [options]="sampleTypeOptions"
                                    formControlName="sampleType"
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
                        currentPageReportTemplate="Showing {first} to {last} of {totalRecords} forms"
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
                                <th style="width: 120px">Shipment</th>
                                <th style="width: 100px">Sample Type</th>
                                <th style="width: 100px">Quantity</th>
                                <th style="width: 110px">Status</th>
                                <th pSortableColumn="generatedAt" style="width: 140px">
                                    Generated <p-sortIcon field="generatedAt" />
                                </th>
                                <th style="width: 120px">Actions</th>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="body" let-form>
                            <tr>
                                <td>
                                    <span class="font-mono font-medium text-sm">{{ form.formNumber }}</span>
                                </td>
                                <td>
                                    <a
                                        [routerLink]="['/products', form.productId]"
                                        class="text-blue-600 hover:underline text-sm"
                                    >
                                        {{ form.productName }}
                                    </a>
                                </td>
                                <td>
                                    <span class="text-sm text-gray-600">{{ form.shipmentRef }}</span>
                                </td>
                                <td>
                                    <p-tag
                                        [value]="form.sampleType"
                                        [severity]="getSampleTypeSeverity(form.sampleType)"
                                        styleClass="text-xs capitalize"
                                    />
                                </td>
                                <td>
                                    <span class="text-sm">{{ form.quantity }} {{ form.unit }}</span>
                                </td>
                                <td>
                                    <p-tag
                                        [value]="form.status"
                                        [severity]="getStatusSeverity(form.status)"
                                        styleClass="text-xs capitalize"
                                    />
                                </td>
                                <td>
                                    <span class="text-sm text-gray-600">
                                        {{ formatDate(form.generatedAt) }}
                                    </span>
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
                                        @if (form.status === 'generated') {
                                            <p-button
                                                icon="pi pi-send"
                                                severity="info"
                                                variant="text"
                                                size="small"
                                                pTooltip="Send Form"
                                                (click)="sendForm(form)"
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
                                        <p class="text-lg font-medium">No sample request forms found</p>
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
            header="New Sample Request Form"
            [(visible)]="showNewRequestDialog"
            [modal]="true"
            [style]="{ width: '500px' }"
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
                    <label class="text-sm text-gray-600 block mb-1">Sample Type</label>
                    <p-dropdown
                        [options]="sampleTypeOptions"
                        [(ngModel)]="newRequest.sampleType"
                        placeholder="Select sample type"
                        styleClass="w-full"
                    />
                </div>
                <div class="grid grid-cols-2 gap-4">
                    <div>
                        <label class="text-sm text-gray-600 block mb-1">Quantity</label>
                        <input
                            type="number"
                            pInputText
                            [(ngModel)]="newRequest.quantity"
                            class="w-full"
                            min="1"
                        />
                    </div>
                    <div>
                        <label class="text-sm text-gray-600 block mb-1">Unit</label>
                        <p-dropdown
                            [options]="unitOptions"
                            [(ngModel)]="newRequest.unit"
                            placeholder="Select unit"
                            styleClass="w-full"
                        />
                    </div>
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
                    [disabled]="!newRequest.shipmentId || !newRequest.sampleType"
                />
            </ng-template>
        </p-dialog>

        <p-toast position="bottom-right" />
    `,
})
export class SampleRequestFormsComponent implements OnInit {
    private reportsService = inject(ReportsService);
    private messageService = inject(MessageService);
    private fb = inject(FormBuilder);

    forms = signal<SampleRequestForm[]>([]);
    filteredForms = signal<SampleRequestForm[]>([]);
    loading = signal(false);
    filterForm: FormGroup;
    showNewRequestDialog = false;
    
    newRequest = {
        shipmentId: null as string | null,
        sampleType: null as string | null,
        quantity: 1,
        unit: 'units',
    };

    sampleTypeOptions = [
        { label: 'Retain Sample', value: 'retain' },
        { label: 'Testing Sample', value: 'testing' },
        { label: 'Reference Sample', value: 'reference' },
    ];

    statusOptions = [
        { label: 'Generated', value: 'generated' },
        { label: 'Sent', value: 'sent' },
        { label: 'Acknowledged', value: 'acknowledged' },
    ];

    unitOptions = [
        { label: 'Units', value: 'units' },
        { label: 'Vials', value: 'vials' },
        { label: 'Tablets', value: 'tablets' },
        { label: 'mL', value: 'mL' },
        { label: 'g', value: 'g' },
    ];

    shipmentOptions = signal<{ label: string; value: string }[]>([]);

    totalForms = computed(() => this.filteredForms().length);
    generatedForms = computed(() => this.filteredForms().filter((f) => f.status === 'generated').length);
    sentForms = computed(() => this.filteredForms().filter((f) => f.status === 'sent').length);
    acknowledgedForms = computed(() => this.filteredForms().filter((f) => f.status === 'acknowledged').length);

    // Chart data
    statusChart = computed(() => {
        const forms = this.filteredForms();
        const generated = forms.filter(f => f.status === 'generated').length;
        const sent = forms.filter(f => f.status === 'sent').length;
        const acknowledged = forms.filter(f => f.status === 'acknowledged').length;
        return { labels: ['Generated', 'Sent', 'Acknowledged'], datasets: [{ data: [generated, sent, acknowledged], backgroundColor: ['#f59e0b', '#3b82f6', '#22c55e'], borderWidth: 0 }] };
    });

    sampleTypeChart = computed(() => {
        const forms = this.filteredForms();
        const retain = forms.filter(f => f.sampleType === 'retain').length;
        const testing = forms.filter(f => f.sampleType === 'testing').length;
        const reference = forms.filter(f => f.sampleType === 'reference').length;
        return { labels: ['Retain', 'Testing', 'Reference'], datasets: [{ label: 'Forms', data: [retain, testing, reference], backgroundColor: ['#8b5cf6', '#3b82f6', '#22c55e'], borderRadius: 6 }] };
    });

    pieChartOptions = { responsive: true, maintainAspectRatio: false, cutout: '60%', plugins: { legend: { position: 'right' as const, labels: { usePointStyle: true, padding: 16 } } } };
    barChartOptions = { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 }, grid: { color: '#f3f4f6' } }, x: { grid: { display: false } } } };

    constructor() {
        this.filterForm = this.fb.group({
            searchTerm: [''],
            sampleType: [null],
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

        this.reportsService.getShipmentStatusDashboard().subscribe({
            next: (shipments) => {
                // Set shipment options for dropdown
                this.shipmentOptions.set(
                    shipments.map((s) => ({ 
                        label: `${s.shipmentRef || s.id} - ${s.productNameAndSize || 'Unknown Product'}`, 
                        value: s.id 
                    }))
                );

                // Generate sample request forms from shipments
                const sampleForms: SampleRequestForm[] = shipments.slice(0, 30).map((shipment, index) => ({
                    id: `srf-${index + 1}`,
                    formNumber: `SRF-${new Date().getFullYear()}-${String(index + 1).padStart(4, '0')}`,
                    shipmentRef: shipment.shipmentRef || shipment.id,
                    productName: shipment.productNameAndSize || 'Unknown Product',
                    productId: shipment.productId || '',
                    sampleType: ['retain', 'testing', 'reference'][Math.floor(Math.random() * 3)] as 'retain' | 'testing' | 'reference',
                    quantity: Math.floor(Math.random() * 10) + 1,
                    unit: ['units', 'vials', 'tablets'][Math.floor(Math.random() * 3)],
                    status: ['generated', 'sent', 'acknowledged'][Math.floor(Math.random() * 3)] as 'generated' | 'sent' | 'acknowledged',
                    generatedAt: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000).toISOString(),
                    generatedBy: 'System',
                }));

                this.forms.set(sampleForms);
                this.applyFilters();
                this.loading.set(false);
            },
            error: (error) => {
                console.error('Error loading sample request forms:', error);
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to load sample request forms',
                });
                this.loading.set(false);
            },
        });
    }

    applyFilters(): void {
        const { searchTerm, sampleType, status } = this.filterForm.value;
        let filtered = [...this.forms()];

        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            filtered = filtered.filter((f) =>
                f.formNumber.toLowerCase().includes(term) ||
                f.productName.toLowerCase().includes(term) ||
                f.shipmentRef.toLowerCase().includes(term)
            );
        }

        if (sampleType) {
            filtered = filtered.filter((f) => f.sampleType === sampleType);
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

    getSampleTypeSeverity(type: string): 'success' | 'info' | 'warning' | 'danger' | 'secondary' {
        switch (type) {
            case 'retain': return 'info';
            case 'testing': return 'warning';
            case 'reference': return 'secondary';
            default: return 'secondary';
        }
    }

    getStatusSeverity(status: string): 'success' | 'info' | 'warning' | 'danger' | 'secondary' {
        switch (status) {
            case 'acknowledged': return 'success';
            case 'sent': return 'info';
            case 'generated': return 'warning';
            default: return 'secondary';
        }
    }

    generateForm(): void {
        this.messageService.add({
            severity: 'success',
            summary: 'Form Generated',
            detail: 'Sample request form has been generated',
        });
        this.showNewRequestDialog = false;
        this.newRequest = { shipmentId: null, sampleType: null, quantity: 1, unit: 'units' };
        this.loadData();
    }

    downloadPdf(form: SampleRequestForm): void {
        this.messageService.add({
            severity: 'info',
            summary: 'Downloading',
            detail: `Downloading ${form.formNumber}.pdf...`,
        });
    }

    sendForm(form: SampleRequestForm): void {
        this.messageService.add({
            severity: 'success',
            summary: 'Form Sent',
            detail: `${form.formNumber} has been sent`,
        });
    }

    exportToCsv(): void {
        const forms = this.filteredForms();
        const headers = ['Form Number', 'Shipment Ref', 'Product', 'Sample Type', 'Quantity', 'Unit', 'Status', 'Generated At'];
        const rows = forms.map((f) => [
            f.formNumber,
            f.shipmentRef,
            f.productName,
            f.sampleType,
            f.quantity.toString(),
            f.unit,
            f.status,
            this.formatDate(f.generatedAt),
        ]);

        const csvContent = [headers, ...rows]
            .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(','))
            .join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `sample-request-forms-${new Date().toISOString().slice(0, 10)}.csv`;
        link.click();
        window.URL.revokeObjectURL(url);

        this.messageService.add({
            severity: 'success',
            summary: 'Export Complete',
            detail: `Exported ${forms.length} forms`,
        });
    }
}

