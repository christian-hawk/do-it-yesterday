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
import { TooltipModule } from 'primeng/tooltip';
import { MultiSelectModule } from 'primeng/multiselect';
import { ChartModule } from 'primeng/chart';
import { HeaderComponent } from '@/app/shared/components';
import { ProductService } from '@/app/core/services';
import { ProductResponseDto } from '@qc/shared';
import { getProductStatusLabel } from '@qc/shared/enums';

@Component({
    selector: 'qc-product-master-database',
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
        TooltipModule,
        MultiSelectModule,
        ChartModule,
        RouterLink,
        HeaderComponent,
    ],
    providers: [MessageService],
    template: `
        <qc-header title="Product Master Database Report">
            <div class="flex gap-4">
                <p-button
                    label="Export CSV"
                    icon="pi pi-download"
                    severity="secondary"
                    variant="outlined"
                    (click)="exportToCsv()"
                    [disabled]="loading() || filteredProducts().length === 0"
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
                            <p class="text-sm text-gray-500 mb-1">Total Products</p>
                            <p class="text-2xl font-bold text-gray-800">{{ totalProducts() }}</p>
                        </div>
                        <div class="p-3 bg-emerald-50 rounded-lg">
                            <i class="pi pi-box text-emerald-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">With DIN</p>
                            <p class="text-2xl font-bold text-blue-600">{{ productsWithDin() }}</p>
                        </div>
                        <div class="p-3 bg-blue-50 rounded-lg">
                            <i class="pi pi-id-card text-blue-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">With NPN</p>
                            <p class="text-2xl font-bold text-purple-600">{{ productsWithNpn() }}</p>
                        </div>
                        <div class="p-3 bg-purple-50 rounded-lg">
                            <i class="pi pi-verified text-purple-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Discontinued</p>
                            <p class="text-2xl font-bold text-amber-600">{{ discontinuedProducts() }}</p>
                        </div>
                        <div class="p-3 bg-amber-50 rounded-lg">
                            <i class="pi pi-ban text-amber-600 text-xl"></i>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Charts Section -->
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">Products by Dosage Form</h3>
                    <div style="height: 280px">
                        <p-chart type="doughnut" [data]="dosageFormChart()" [options]="pieChartOptions" />
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">Product Status Overview</h3>
                    <div style="height: 280px">
                        <p-chart type="bar" [data]="statusChart()" [options]="barChartOptions" />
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
                                    placeholder="Search products..."
                                    class="w-full"
                                    formControlName="searchTerm"
                                />
                            </div>
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Dosage Form</label>
                                <p-dropdown
                                    [options]="dosageFormOptions()"
                                    formControlName="dosageForm"
                                    placeholder="All dosage forms"
                                    [showClear]="true"
                                    styleClass="w-full"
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
                        [value]="filteredProducts()"
                        [paginator]="true"
                        [rows]="10"
                        [rowsPerPageOptions]="[10, 25, 50, 100]"
                        [showCurrentPageReport]="true"
                        currentPageReportTemplate="Showing {first} to {last} of {totalRecords} products"
                        styleClass="p-datatable-sm"
                        responsiveLayout="scroll"
                        [loading]="loading()"
                        [sortField]="'productName'"
                        [sortOrder]="1"
                    >
                        <ng-template pTemplate="header">
                            <tr>
                                <th pSortableColumn="productName">
                                    Product Name <p-sortIcon field="productName" />
                                </th>
                                <th pSortableColumn="din" style="width: 100px">
                                    DIN <p-sortIcon field="din" />
                                </th>
                                <th pSortableColumn="npn" style="width: 100px">
                                    NPN <p-sortIcon field="npn" />
                                </th>
                                <th style="width: 120px">Size</th>
                                <th pSortableColumn="dosageForm" style="width: 130px">
                                    Dosage Form <p-sortIcon field="dosageForm" />
                                </th>
                                <th style="width: 100px">Shelf Life</th>
                                <th style="width: 100px">Status</th>
                                <th pSortableColumn="createdAt" style="width: 110px">
                                    Created <p-sortIcon field="createdAt" />
                                </th>
                                <th style="width: 60px"></th>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="body" let-product>
                            <tr [ngClass]="{ 'opacity-60': product.discontinuationStatus !== 'ACTIVE' }">
                                <td>
                                    <a
                                        [routerLink]="['/mpd/products', product.id]"
                                        class="text-lime-600 hover:underline font-medium"
                                    >
                                        {{ product.productName }}
                                    </a>
                                    @if (product.alternateName) {
                                        <span class="block text-xs text-gray-400">{{ product.alternateName }}</span>
                                    }
                                    @if (product.clientProductNumber) {
                                        <span class="block text-xs text-gray-400 font-mono">
                                            {{ product.clientProductNumber }}
                                        </span>
                                    }
                                </td>
                                <td>
                                    <span class="font-mono text-sm" [ngClass]="{ 'text-gray-300': !product.din }">
                                        {{ product.din || '—' }}
                                    </span>
                                </td>
                                <td>
                                    <span class="font-mono text-sm" [ngClass]="{ 'text-gray-300': !product.npn }">
                                        {{ product.npn || '—' }}
                                    </span>
                                </td>
                                <td>
                                    @if (product.size) {
                                        <span>{{ product.size }}</span>
                                    } @else {
                                        <span class="text-gray-300">—</span>
                                    }
                                </td>
                                <td>
                                    @if (product.dosageForm) {
                                        <span class="px-2 py-0.5 bg-gray-100 text-gray-700 text-xs rounded">
                                            {{ product.dosageForm }}
                                        </span>
                                    } @else {
                                        <span class="text-gray-300">—</span>
                                    }
                                </td>
                                <td>
                                    @if (product.shelfLifeMonths) {
                                        <span>{{ product.shelfLifeMonths }} months</span>
                                    } @else {
                                        <span class="text-gray-300">—</span>
                                    }
                                </td>
                                <td>
                                    @if (product.isReworked) {
                                        <p-tag
                                            value="Reworked"
                                            severity="warning"
                                            icon="pi pi-refresh"
                                            styleClass="text-xs"
                                        />
                                    } @else if (product.discontinuationStatus === 'DISCONTINUED') {
                                        <p-tag
                                            [value]="getProductStatusLabel(product.discontinuationStatus)"
                                            severity="danger"
                                            icon="pi pi-ban"
                                            styleClass="text-xs"
                                        />
                                    } @else if (product.discontinuationStatus === 'ON_HOLD') {
                                        <p-tag
                                            [value]="getProductStatusLabel(product.discontinuationStatus)"
                                            severity="warning"
                                            icon="pi pi-pause"
                                            styleClass="text-xs"
                                        />
                                    } @else {
                                        <p-tag
                                            [value]="getProductStatusLabel(product.discontinuationStatus)"
                                            severity="success"
                                            icon="pi pi-check"
                                            styleClass="text-xs"
                                        />
                                    }
                                </td>
                                <td>
                                    <span class="text-xs text-gray-500">
                                        {{ formatDate(product.createdAt) }}
                                    </span>
                                </td>
                                <td>
                                    <p-button
                                        icon="pi pi-external-link"
                                        variant="text"
                                        severity="secondary"
                                        size="small"
                                        [routerLink]="['/mpd/products', product.id]"
                                        [pTooltip]="'View details'"
                                    />
                                </td>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="emptymessage">
                            <tr>
                                <td colspan="9" class="text-center py-12">
                                    <div class="text-gray-500">
                                        <i class="pi pi-box text-4xl mb-3 block"></i>
                                        <p class="text-lg font-medium">No products found</p>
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
export class ProductMasterDatabaseComponent implements OnInit {
    private productService = inject(ProductService);
    private messageService = inject(MessageService);
    private fb = inject(FormBuilder);

    getProductStatusLabel = getProductStatusLabel;

    products = signal<ProductResponseDto[]>([]);
    filteredProducts = signal<ProductResponseDto[]>([]);
    loading = signal(false);
    filterForm: FormGroup;

    statusOptions = [
        { label: 'Active', value: 'active' },
        { label: 'Discontinued', value: 'discontinued' },
        { label: 'On Hold', value: 'on_hold' },
        { label: 'Reworked', value: 'reworked' },
    ];

    // Computed statistics
    totalProducts = computed(() => this.filteredProducts().length);
    
    productsWithDin = computed(() =>
        this.filteredProducts().filter((p) => p.din && p.din !== 'N/A').length,
    );

    productsWithNpn = computed(() =>
        this.filteredProducts().filter((p) => p.npn && p.npn !== 'N/A').length,
    );

    discontinuedProducts = computed(() =>
        this.filteredProducts().filter((p) => p.discontinuationStatus === 'DISCONTINUED').length,
    );

    dosageFormOptions = computed(() => {
        const forms = new Set<string>();
        this.products().forEach((p) => {
            if (p.dosageForm) forms.add(p.dosageForm);
        });
        return Array.from(forms).map((f) => ({ label: f, value: f }));
    });

    // Chart data
    dosageFormChart = computed(() => {
        const products = this.filteredProducts();
        const formCounts: Record<string, number> = {};
        
        products.forEach(p => {
            const form = p.dosageForm || 'Unspecified';
            formCounts[form] = (formCounts[form] || 0) + 1;
        });

        const sortedEntries = Object.entries(formCounts).sort((a, b) => b[1] - a[1]).slice(0, 8);
        const colors = ['#84cc16', '#22c55e', '#14b8a6', '#06b6d4', '#3b82f6', '#8b5cf6', '#d946ef', '#f43f5e'];

        return {
            labels: sortedEntries.map(([k]) => k),
            datasets: [{
                data: sortedEntries.map(([, v]) => v),
                backgroundColor: colors.slice(0, sortedEntries.length),
                borderWidth: 0
            }]
        };
    });

    statusChart = computed(() => {
        const products = this.filteredProducts();
        const active = products.filter(p => p.discontinuationStatus === 'ACTIVE' && !p.isReworked).length;
        const discontinued = products.filter(p => p.discontinuationStatus === 'DISCONTINUED').length;
        const onHold = products.filter(p => p.discontinuationStatus === 'ON_HOLD').length;
        const reworked = products.filter(p => p.isReworked).length;
        const withDin = products.filter(p => p.din && p.din !== 'N/A').length;
        const withNpn = products.filter(p => p.npn && p.npn !== 'N/A').length;

        return {
            labels: ['Active', 'Discontinued', 'On Hold', 'Reworked', 'With DIN', 'With NPN'],
            datasets: [{
                label: 'Products',
                data: [active, discontinued, onHold, reworked, withDin, withNpn],
                backgroundColor: ['#22c55e', '#ef4444', '#eab308', '#f59e0b', '#3b82f6', '#8b5cf6'],
                borderRadius: 6
            }]
        };
    });

    pieChartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '60%',
        plugins: {
            legend: { position: 'right' as const, labels: { usePointStyle: true, padding: 12, font: { size: 11 } } }
        }
    };

    barChartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: 'y' as const,
        plugins: { legend: { display: false } },
        scales: {
            x: { beginAtZero: true, ticks: { stepSize: 1 }, grid: { color: '#f3f4f6' } },
            y: { grid: { display: false } }
        }
    };

    constructor() {
        this.filterForm = this.fb.group({
            searchTerm: [''],
            dosageForm: [null],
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
        this.productService.getAllProducts().subscribe({
            next: (data) => {
                this.products.set(data);
                this.applyFilters();
                this.loading.set(false);
            },
            error: (error: unknown) => {
                console.error('Error loading products:', error);
                let errorMessage = 'Failed to load product data';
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
        const { searchTerm, dosageForm, status } = this.filterForm.value;
        let filtered = [...this.products()];

        // Search filter
        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            filtered = filtered.filter(
                (p) =>
                    (p.productName || '').toLowerCase().includes(term) ||
                    (p.alternateName || '').toLowerCase().includes(term) ||
                    (p.din || '').toLowerCase().includes(term) ||
                    (p.npn || '').toLowerCase().includes(term) ||
                    (p.clientProductNumber || '').toLowerCase().includes(term),
            );
        }

        // Dosage form filter
        if (dosageForm) {
            filtered = filtered.filter((p) => p.dosageForm === dosageForm);
        }

        // Status filter
        if (status) {
            switch (status) {
                case 'active':
                    filtered = filtered.filter((p) => p.discontinuationStatus === 'ACTIVE' && !p.isReworked);
                    break;
                case 'discontinued':
                    filtered = filtered.filter((p) => p.discontinuationStatus === 'DISCONTINUED');
                    break;
                case 'on_hold':
                    filtered = filtered.filter((p) => p.discontinuationStatus === 'ON_HOLD');
                    break;
                case 'reworked':
                    filtered = filtered.filter((p) => p.isReworked);
                    break;
            }
        }

        this.filteredProducts.set(filtered);
    }

    clearFilters(): void {
        this.filterForm.reset();
    }

    formatDate(date: Date | string | null | undefined): string {
        if (!date) return '—';
        return new Date(date).toLocaleDateString('en-CA');
    }

    exportToCsv(): void {
        const products = this.filteredProducts();
        const headers = [
            'Product Name',
            'Alternate Name',
            'Client Product Number',
            'DIN',
            'NPN',
            'UPC/GTIN',
            'Size',
            'Dosage Form',
            'Dosage Strength',
            'Active Ingredients',
            'Schedule',
            'Shelf Life (months)',
            'Storage Conditions',
            'Product Status',
            'Is Reworked',
            'Created At',
            'Updated At',
        ];

        const rows = products.map((p) => [
            p.productName || '',
            p.alternateName || '',
            p.clientProductNumber || '',
            p.din || '',
            p.npn || '',
            p.upcGtin || '',
            p.size || '',
            p.dosageForm || '',
            '', // dosageStrength not in DTO
            p.activeIngredients || '',
            p.schedule || '',
            p.shelfLifeMonths?.toString() || '',
            p.labelledStorageConditions || '',
            getProductStatusLabel(p.discontinuationStatus),
            p.isReworked ? 'Yes' : 'No',
            p.createdAt ? new Date(p.createdAt).toISOString() : '',
            p.updatedAt ? new Date(p.updatedAt).toISOString() : '',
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
        link.download = `product-master-database-${new Date().toISOString().slice(0, 10)}.csv`;
        link.click();
        window.URL.revokeObjectURL(url);

        this.messageService.add({
            severity: 'success',
            summary: 'Export Complete',
            detail: `Exported ${products.length} products to CSV`,
        });
    }
}

