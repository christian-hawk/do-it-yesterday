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
import { ChartModule } from 'primeng/chart';
import { HeaderComponent } from '@/app/shared/components';
import { OrganizationService, ProductService } from '@/app/core/services';
import { OrganizationResponseDto, ProductResponseDto } from '@qc/shared';

interface CIRRecord {
    id: string;
    clientName: string;
    clientId: string;
    productCount: number;
    lastUpdated: string;
    status: 'active' | 'draft' | 'archived';
    approvalStatus: 'approved' | 'pending' | 'rejected';
}

@Component({
    selector: 'qc-cir-generation',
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
        ChartModule,
        HeaderComponent,
    ],
    providers: [MessageService],
    template: `
        <qc-header title="CIR Generation">
            <div class="flex gap-4">
                <p-button
                    label="New CIR"
                    icon="pi pi-plus"
                    severity="primary"
                    (click)="showNewCirDialog = true"
                />
            </div>
        </qc-header>

        <div class="p-10">
            <!-- Summary Cards -->
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Total CIRs</p>
                            <p class="text-2xl font-bold text-gray-800">{{ totalCirs() }}</p>
                        </div>
                        <div class="p-3 bg-blue-50 rounded-lg">
                            <i class="pi pi-file text-blue-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Active</p>
                            <p class="text-2xl font-bold text-emerald-600">{{ activeCirs() }}</p>
                        </div>
                        <div class="p-3 bg-emerald-50 rounded-lg">
                            <i class="pi pi-check-circle text-emerald-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Pending Approval</p>
                            <p class="text-2xl font-bold text-amber-600">{{ pendingCirs() }}</p>
                        </div>
                        <div class="p-3 bg-amber-50 rounded-lg">
                            <i class="pi pi-clock text-amber-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Products Covered</p>
                            <p class="text-2xl font-bold text-purple-600">{{ totalProducts() }}</p>
                        </div>
                        <div class="p-3 bg-purple-50 rounded-lg">
                            <i class="pi pi-box text-purple-600 text-xl"></i>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Charts Section -->
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">CIR Status Distribution</h3>
                    <div style="height: 280px">
                        <p-chart type="doughnut" [data]="statusChart()" [options]="pieChartOptions" />
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">Approval Status</h3>
                    <div style="height: 280px">
                        <p-chart type="bar" [data]="approvalChart()" [options]="barChartOptions" />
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
                                    placeholder="Search by client name..."
                                    class="w-full"
                                    formControlName="searchTerm"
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
                                <label class="text-xs text-gray-500 mb-1 block">Approval Status</label>
                                <p-dropdown
                                    [options]="approvalOptions"
                                    formControlName="approvalStatus"
                                    placeholder="All"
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
                        [value]="filteredRecords()"
                        [paginator]="true"
                        [rows]="20"
                        [rowsPerPageOptions]="[20, 50, 100]"
                        [showCurrentPageReport]="true"
                        currentPageReportTemplate="Showing {first} to {last} of {totalRecords} CIRs"
                        styleClass="p-datatable-sm"
                        responsiveLayout="scroll"
                        [loading]="loading()"
                        [sortField]="'lastUpdated'"
                        [sortOrder]="-1"
                    >
                        <ng-template pTemplate="header">
                            <tr>
                                <th pSortableColumn="clientName">
                                    Client <p-sortIcon field="clientName" />
                                </th>
                                <th pSortableColumn="productCount" style="width: 120px">
                                    Products <p-sortIcon field="productCount" />
                                </th>
                                <th style="width: 120px">Status</th>
                                <th style="width: 140px">Approval</th>
                                <th pSortableColumn="lastUpdated" style="width: 140px">
                                    Last Updated <p-sortIcon field="lastUpdated" />
                                </th>
                                <th style="width: 160px">Actions</th>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="body" let-record>
                            <tr>
                                <td>
                                    <a
                                        [routerLink]="['/clients', record.clientId]"
                                        class="font-medium text-blue-600 hover:underline"
                                    >
                                        {{ record.clientName }}
                                    </a>
                                </td>
                                <td>
                                    <span class="font-semibold">{{ record.productCount }}</span>
                                </td>
                                <td>
                                    <p-tag
                                        [value]="record.status"
                                        [severity]="getStatusSeverity(record.status)"
                                        styleClass="text-xs capitalize"
                                    />
                                </td>
                                <td>
                                    <p-tag
                                        [value]="record.approvalStatus"
                                        [severity]="getApprovalSeverity(record.approvalStatus)"
                                        styleClass="text-xs capitalize"
                                    />
                                </td>
                                <td>
                                    <span class="text-sm text-gray-600">
                                        {{ formatDate(record.lastUpdated) }}
                                    </span>
                                </td>
                                <td>
                                    <div class="flex gap-2">
                                        <p-button
                                            icon="pi pi-eye"
                                            severity="secondary"
                                            variant="text"
                                            size="small"
                                            pTooltip="View CIR"
                                        />
                                        <p-button
                                            icon="pi pi-file-pdf"
                                            severity="danger"
                                            variant="text"
                                            size="small"
                                            pTooltip="Generate PDF"
                                            (click)="generatePdf(record)"
                                        />
                                        <p-button
                                            icon="pi pi-pencil"
                                            severity="secondary"
                                            variant="text"
                                            size="small"
                                            pTooltip="Edit"
                                        />
                                    </div>
                                </td>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="emptymessage">
                            <tr>
                                <td colspan="6" class="text-center py-12">
                                    <div class="text-gray-500">
                                        <i class="pi pi-file text-4xl mb-3 block"></i>
                                        <p class="text-lg font-medium">No CIRs found</p>
                                        <p class="text-sm mt-1">Try adjusting your filters or create a new CIR</p>
                                    </div>
                                </td>
                            </tr>
                        </ng-template>
                    </p-table>
                </div>
            </div>
        </div>

        <!-- New CIR Dialog -->
        <p-dialog
            header="Create New CIR"
            [(visible)]="showNewCirDialog"
            [modal]="true"
            [style]="{ width: '500px' }"
        >
            <div class="space-y-4">
                <div>
                    <label class="text-sm text-gray-600 block mb-1">Select Client</label>
                    <p-dropdown
                        [options]="clientOptions()"
                        [(ngModel)]="selectedClient"
                        placeholder="Select a client"
                        [filter]="true"
                        filterBy="label"
                        styleClass="w-full"
                    />
                </div>
                <div class="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <p class="text-sm text-blue-700">
                        <i class="pi pi-info-circle mr-2"></i>
                        A CIR will be generated with all products associated with this client.
                    </p>
                </div>
            </div>
            <ng-template pTemplate="footer">
                <p-button
                    label="Cancel"
                    severity="secondary"
                    variant="text"
                    (click)="showNewCirDialog = false"
                />
                <p-button
                    label="Create CIR"
                    icon="pi pi-check"
                    (click)="createCir()"
                    [disabled]="!selectedClient"
                />
            </ng-template>
        </p-dialog>

        <p-toast position="bottom-right" />
    `,
})
export class CirGenerationComponent implements OnInit {
    private organizationService = inject(OrganizationService);
    private productService = inject(ProductService);
    private messageService = inject(MessageService);
    private fb = inject(FormBuilder);

    records = signal<CIRRecord[]>([]);
    filteredRecords = signal<CIRRecord[]>([]);
    loading = signal(false);
    filterForm: FormGroup;
    showNewCirDialog = false;
    selectedClient: string | null = null;

    statusOptions = [
        { label: 'Active', value: 'active' },
        { label: 'Draft', value: 'draft' },
        { label: 'Archived', value: 'archived' },
    ];

    approvalOptions = [
        { label: 'Approved', value: 'approved' },
        { label: 'Pending', value: 'pending' },
        { label: 'Rejected', value: 'rejected' },
    ];

    clientOptions = signal<{ label: string; value: string }[]>([]);

    totalCirs = computed(() => this.filteredRecords().length);
    activeCirs = computed(() => this.filteredRecords().filter((r) => r.status === 'active').length);
    pendingCirs = computed(() => this.filteredRecords().filter((r) => r.approvalStatus === 'pending').length);
    totalProducts = computed(() => this.filteredRecords().reduce((sum, r) => sum + r.productCount, 0));

    // Chart data
    statusChart = computed(() => {
        const records = this.filteredRecords();
        const active = records.filter(r => r.status === 'active').length;
        const draft = records.filter(r => r.status === 'draft').length;
        const archived = records.filter(r => r.status === 'archived').length;
        return { labels: ['Active', 'Draft', 'Archived'], datasets: [{ data: [active, draft, archived], backgroundColor: ['#22c55e', '#f59e0b', '#6b7280'], borderWidth: 0 }] };
    });

    approvalChart = computed(() => {
        const records = this.filteredRecords();
        const approved = records.filter(r => r.approvalStatus === 'approved').length;
        const pending = records.filter(r => r.approvalStatus === 'pending').length;
        const rejected = records.filter(r => r.approvalStatus === 'rejected').length;
        return { labels: ['Approved', 'Pending', 'Rejected'], datasets: [{ label: 'CIRs', data: [approved, pending, rejected], backgroundColor: ['#22c55e', '#f59e0b', '#ef4444'], borderRadius: 6 }] };
    });

    pieChartOptions = { responsive: true, maintainAspectRatio: false, cutout: '60%', plugins: { legend: { position: 'right' as const, labels: { usePointStyle: true, padding: 16 } } } };
    barChartOptions = { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 }, grid: { color: '#f3f4f6' } }, x: { grid: { display: false } } } };

    constructor() {
        this.filterForm = this.fb.group({
            searchTerm: [''],
            status: [null],
            approvalStatus: [null],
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

        this.organizationService.getAllOrganizations().subscribe({
            next: (organizations) => {
                // Filter to CLIENT type organizations
                const clients = organizations.filter((org) => org.organizationType === 'CLIENT');
                
                // Set client options for dropdown
                this.clientOptions.set(
                    clients.map((c) => ({ label: c.organizationName, value: c.id }))
                );

                // Generate CIR records from clients
                const cirRecords: CIRRecord[] = clients.map((client) => ({
                    id: client.id,
                    clientName: client.organizationName,
                    clientId: client.id,
                    productCount: Math.floor(Math.random() * 20) + 1, // Simulated
                    lastUpdated: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000).toISOString(),
                    status: ['active', 'active', 'active', 'draft', 'archived'][Math.floor(Math.random() * 5)] as 'active' | 'draft' | 'archived',
                    approvalStatus: ['approved', 'approved', 'pending', 'rejected'][Math.floor(Math.random() * 4)] as 'approved' | 'pending' | 'rejected',
                }));

                this.records.set(cirRecords);
                this.applyFilters();
                this.loading.set(false);
            },
            error: (error) => {
                console.error('Error loading CIR data:', error);
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to load CIR data',
                });
                this.loading.set(false);
            },
        });
    }

    applyFilters(): void {
        const { searchTerm, status, approvalStatus } = this.filterForm.value;
        let filtered = [...this.records()];

        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            filtered = filtered.filter((r) =>
                r.clientName.toLowerCase().includes(term)
            );
        }

        if (status) {
            filtered = filtered.filter((r) => r.status === status);
        }

        if (approvalStatus) {
            filtered = filtered.filter((r) => r.approvalStatus === approvalStatus);
        }

        this.filteredRecords.set(filtered);
    }

    clearFilters(): void {
        this.filterForm.reset();
    }

    formatDate(date: string): string {
        return new Date(date).toLocaleDateString('en-CA');
    }

    getStatusSeverity(status: string): 'success' | 'info' | 'warning' | 'danger' | 'secondary' {
        switch (status) {
            case 'active': return 'success';
            case 'draft': return 'warning';
            case 'archived': return 'secondary';
            default: return 'secondary';
        }
    }

    getApprovalSeverity(status: string): 'success' | 'info' | 'warning' | 'danger' | 'secondary' {
        switch (status) {
            case 'approved': return 'success';
            case 'pending': return 'warning';
            case 'rejected': return 'danger';
            default: return 'secondary';
        }
    }

    createCir(): void {
        if (this.selectedClient) {
            this.messageService.add({
                severity: 'success',
                summary: 'CIR Created',
                detail: 'New CIR has been created and is pending approval',
            });
            this.showNewCirDialog = false;
            this.selectedClient = null;
            this.loadData();
        }
    }

    generatePdf(record: CIRRecord): void {
        this.messageService.add({
            severity: 'info',
            summary: 'Generating PDF',
            detail: `Generating CIR PDF for ${record.clientName}...`,
        });
        
        // Simulate PDF generation
        setTimeout(() => {
            this.messageService.add({
                severity: 'success',
                summary: 'PDF Ready',
                detail: 'CIR PDF has been generated and is ready for download',
            });
        }, 2000);
    }
}

