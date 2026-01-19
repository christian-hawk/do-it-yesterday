import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { DropdownModule } from 'primeng/dropdown';
import { ToastModule } from 'primeng/toast';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { ChartModule } from 'primeng/chart';
import { HeaderComponent } from '@/app/shared/components';
import { ProductService, OrganizationService, ReportsService, ShipmentReportItem } from '@/app/core/services';
import { ProductResponseDto, OrganizationResponseDto } from '@qc/shared';

interface ProductUsageItem {
    productId: string;
    productName: string;
    din: string | null;
    dosageForm: string | null;
    totalShipments: number;
    activeShipments: number;
    completedShipments: number;
    avgCycleTimeDays: number | null;
    topFabricator: string | null;
    topFabricatorCount: number;
    lastShipmentDate: string | null;
}

@Component({
    selector: 'qc-product-usage-analytics',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        RouterLink,
        ButtonModule,
        TableModule,
        InputTextModule,
        DropdownModule,
        ToastModule,
        TagModule,
        TooltipModule,
        ChartModule,
        HeaderComponent,
    ],
    providers: [MessageService],
    template: `
        <qc-header title="Product Usage Analytics">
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
                            <p class="text-sm text-gray-500 mb-1">Total Products</p>
                            <p class="text-2xl font-bold text-gray-800">{{ totalProducts() }}</p>
                        </div>
                        <div class="p-3 bg-blue-50 rounded-lg">
                            <i class="pi pi-box text-blue-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Total Shipments</p>
                            <p class="text-2xl font-bold text-emerald-600">{{ totalShipments() }}</p>
                        </div>
                        <div class="p-3 bg-emerald-50 rounded-lg">
                            <i class="pi pi-truck text-emerald-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Avg Cycle Time</p>
                            <p class="text-2xl font-bold text-purple-600">{{ avgCycleTime() }} days</p>
                        </div>
                        <div class="p-3 bg-purple-50 rounded-lg">
                            <i class="pi pi-clock text-purple-600 text-xl"></i>
                        </div>
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-gray-500 mb-1">Top Fabricator</p>
                            <p class="text-lg font-bold text-amber-600 truncate" [pTooltip]="topFabricator() || ''">
                                {{ topFabricator() || '—' }}
                            </p>
                        </div>
                        <div class="p-3 bg-amber-50 rounded-lg">
                            <i class="pi pi-building text-amber-600 text-xl"></i>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Charts Section -->
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">Top Products by Shipments</h3>
                    <div style="height: 280px">
                        <p-chart type="bar" [data]="topProductsChart()" [options]="barChartOptions" />
                    </div>
                </div>

                <div class="bg-white border border-neutral-150 rounded-lg p-5 shadow-sm">
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">Shipments by Dosage Form</h3>
                    <div style="height: 280px">
                        <p-chart type="doughnut" [data]="dosageFormChart()" [options]="pieChartOptions" />
                    </div>
                </div>
            </div>

            <!-- Main Table -->
            <div class="border border-neutral-150 rounded-lg overflow-hidden shadow-qc bg-white">
                <div class="p-6">
                    <!-- Filters -->
                    <form [formGroup]="filterForm" class="mb-6">
                        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Search Products</label>
                                <input
                                    type="text"
                                    pInputText
                                    placeholder="Search by name, DIN..."
                                    class="w-full"
                                    formControlName="searchTerm"
                                />
                            </div>
                            <div>
                                <label class="text-xs text-gray-500 mb-1 block">Dosage Form</label>
                                <p-dropdown
                                    [options]="dosageFormOptions()"
                                    formControlName="dosageForm"
                                    placeholder="All forms"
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
                        [value]="filteredItems()"
                        [paginator]="true"
                        [rows]="20"
                        [rowsPerPageOptions]="[20, 50, 100]"
                        [showCurrentPageReport]="true"
                        currentPageReportTemplate="Showing {first} to {last} of {totalRecords} products"
                        styleClass="p-datatable-sm"
                        responsiveLayout="scroll"
                        [loading]="loading()"
                        [sortField]="'totalShipments'"
                        [sortOrder]="-1"
                    >
                        <ng-template pTemplate="header">
                            <tr>
                                <th pSortableColumn="productName">
                                    Product <p-sortIcon field="productName" />
                                </th>
                                <th style="width: 100px">DIN</th>
                                <th style="width: 120px">Dosage Form</th>
                                <th pSortableColumn="totalShipments" style="width: 100px">
                                    Shipments <p-sortIcon field="totalShipments" />
                                </th>
                                <th pSortableColumn="avgCycleTimeDays" style="width: 120px">
                                    Avg Cycle <p-sortIcon field="avgCycleTimeDays" />
                                </th>
                                <th style="width: 180px">Top Fabricator</th>
                                <th pSortableColumn="lastShipmentDate" style="width: 140px">
                                    Last Shipment <p-sortIcon field="lastShipmentDate" />
                                </th>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="body" let-item>
                            <tr>
                                <td>
                                    <a
                                        [routerLink]="['/products', item.productId]"
                                        class="font-medium text-blue-600 hover:underline"
                                    >
                                        {{ item.productName }}
                                    </a>
                                </td>
                                <td>
                                    <span class="text-sm font-mono text-gray-600">
                                        {{ item.din || '—' }}
                                    </span>
                                </td>
                                <td>
                                    @if (item.dosageForm) {
                                        <p-tag
                                            [value]="item.dosageForm"
                                            severity="secondary"
                                            styleClass="text-xs"
                                        />
                                    } @else {
                                        <span class="text-gray-400">—</span>
                                    }
                                </td>
                                <td>
                                    <div class="flex items-center gap-2">
                                        <span class="font-semibold">{{ item.totalShipments }}</span>
                                        @if (item.activeShipments > 0) {
                                            <span class="text-xs text-emerald-600">
                                                ({{ item.activeShipments }} active)
                                            </span>
                                        }
                                    </div>
                                </td>
                                <td>
                                    @if (item.avgCycleTimeDays !== null) {
                                        <span
                                            class="font-medium"
                                            [ngClass]="{
                                                'text-emerald-600': item.avgCycleTimeDays <= 14,
                                                'text-amber-600': item.avgCycleTimeDays > 14 && item.avgCycleTimeDays <= 30,
                                                'text-red-600': item.avgCycleTimeDays > 30
                                            }"
                                        >
                                            {{ item.avgCycleTimeDays }} days
                                        </span>
                                    } @else {
                                        <span class="text-gray-400">—</span>
                                    }
                                </td>
                                <td>
                                    @if (item.topFabricator) {
                                        <div>
                                            <span class="text-sm truncate block max-w-[160px]" [pTooltip]="item.topFabricator">
                                                {{ item.topFabricator }}
                                            </span>
                                            <span class="text-xs text-gray-400">
                                                {{ item.topFabricatorCount }} shipments
                                            </span>
                                        </div>
                                    } @else {
                                        <span class="text-gray-400">—</span>
                                    }
                                </td>
                                <td>
                                    @if (item.lastShipmentDate) {
                                        <span class="text-sm text-gray-600">
                                            {{ formatDate(item.lastShipmentDate) }}
                                        </span>
                                    } @else {
                                        <span class="text-gray-400">Never</span>
                                    }
                                </td>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="emptymessage">
                            <tr>
                                <td colspan="7" class="text-center py-12">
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
export class ProductUsageAnalyticsComponent implements OnInit {
    private productService = inject(ProductService);
    private organizationService = inject(OrganizationService);
    private reportsService = inject(ReportsService);
    private messageService = inject(MessageService);
    private fb = inject(FormBuilder);

    items = signal<ProductUsageItem[]>([]);
    filteredItems = signal<ProductUsageItem[]>([]);
    loading = signal(false);
    filterForm: FormGroup;

    totalProducts = computed(() => this.filteredItems().length);
    totalShipments = computed(() => this.filteredItems().reduce((sum, item) => sum + item.totalShipments, 0));
    
    avgCycleTime = computed(() => {
        const itemsWithCycle = this.filteredItems().filter((item) => item.avgCycleTimeDays !== null);
        if (itemsWithCycle.length === 0) return 0;
        const avg = itemsWithCycle.reduce((sum, item) => sum + (item.avgCycleTimeDays || 0), 0) / itemsWithCycle.length;
        return Math.round(avg);
    });

    topFabricator = computed(() => {
        const fabricatorCounts = new Map<string, number>();
        this.filteredItems().forEach((item) => {
            if (item.topFabricator) {
                const count = fabricatorCounts.get(item.topFabricator) || 0;
                fabricatorCounts.set(item.topFabricator, count + item.topFabricatorCount);
            }
        });
        let maxFabricator = '';
        let maxCount = 0;
        fabricatorCounts.forEach((count, fab) => {
            if (count > maxCount) {
                maxCount = count;
                maxFabricator = fab;
            }
        });
        return maxFabricator || null;
    });

    dosageFormOptions = computed(() => {
        const forms = new Set<string>();
        this.items().forEach((item) => {
            if (item.dosageForm) forms.add(item.dosageForm);
        });
        return Array.from(forms).sort().map((f) => ({ label: f, value: f }));
    });

    // Chart data
    topProductsChart = computed(() => {
        const items = this.filteredItems().slice().sort((a, b) => b.totalShipments - a.totalShipments).slice(0, 8);
        return {
            labels: items.map(i => i.productName.length > 20 ? i.productName.slice(0, 20) + '...' : i.productName),
            datasets: [{
                label: 'Shipments',
                data: items.map(i => i.totalShipments),
                backgroundColor: '#84cc16',
                borderRadius: 6
            }]
        };
    });

    dosageFormChart = computed(() => {
        const items = this.filteredItems();
        const formCounts: Record<string, number> = {};
        items.forEach(i => {
            const form = i.dosageForm || 'Unspecified';
            formCounts[form] = (formCounts[form] || 0) + i.totalShipments;
        });
        const sorted = Object.entries(formCounts).sort((a, b) => b[1] - a[1]).slice(0, 6);
        const colors = ['#84cc16', '#22c55e', '#14b8a6', '#06b6d4', '#3b82f6', '#8b5cf6'];
        return {
            labels: sorted.map(([k]) => k),
            datasets: [{ data: sorted.map(([, v]) => v), backgroundColor: colors, borderWidth: 0 }]
        };
    });

    barChartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: 'y' as const,
        plugins: { legend: { display: false } },
        scales: { x: { beginAtZero: true, grid: { color: '#f3f4f6' } }, y: { grid: { display: false } } }
    };

    pieChartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '60%',
        plugins: { legend: { position: 'right' as const, labels: { usePointStyle: true, padding: 12 } } }
    };

    constructor() {
        this.filterForm = this.fb.group({
            searchTerm: [''],
            dosageForm: [null],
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

        forkJoin({
            products: this.productService.getAllProducts(),
            shipments: this.reportsService.getShipmentStatusDashboard(),
        }).subscribe({
            next: ({ products, shipments }) => {
                const usageItems = this.calculateProductUsage(products, shipments);
                this.items.set(usageItems);
                this.applyFilters();
                this.loading.set(false);
            },
            error: (error) => {
                console.error('Error loading product usage data:', error);
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to load product usage analytics',
                });
                this.loading.set(false);
            },
        });
    }

    private calculateProductUsage(
        products: ProductResponseDto[],
        shipments: ShipmentReportItem[],
    ): ProductUsageItem[] {
        return products.map((product) => {
            // Find shipments for this product
            const productShipments = shipments.filter((s) => s.productId === product.id);
            
            // Calculate fabricator counts
            const fabricatorCounts = new Map<string, number>();
            productShipments.forEach((s) => {
                if (s.fabricator) {
                    const count = fabricatorCounts.get(s.fabricator) || 0;
                    fabricatorCounts.set(s.fabricator, count + 1);
                }
            });

            // Find top fabricator
            let topFabricator: string | null = null;
            let topFabricatorCount = 0;
            fabricatorCounts.forEach((count, fab) => {
                if (count > topFabricatorCount) {
                    topFabricatorCount = count;
                    topFabricator = fab;
                }
            });

            // Calculate avg cycle time (for completed shipments with dates)
            const completedShipments = productShipments.filter((s) => 
                s.projectStatus === 'Completed' || s.projectStatus === 'COMPLETED'
            );
            let avgCycleTimeDays: number | null = null;
            if (completedShipments.length > 0) {
                // Estimate cycle time based on receiving date and updated at
                const cycleTimes = completedShipments
                    .filter((s) => s.receivingDate && s.updatedAt)
                    .map((s) => {
                        const start = new Date(s.receivingDate!);
                        const end = new Date(s.updatedAt);
                        return Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
                    })
                    .filter((days) => days > 0 && days < 365);
                
                if (cycleTimes.length > 0) {
                    avgCycleTimeDays = Math.round(cycleTimes.reduce((a, b) => a + b, 0) / cycleTimes.length);
                }
            }

            // Find last shipment date
            const lastShipment = productShipments
                .filter((s) => s.receivingDate)
                .sort((a, b) => new Date(b.receivingDate!).getTime() - new Date(a.receivingDate!).getTime())[0];

            return {
                productId: product.id,
                productName: product.productName || 'Unknown Product',
                din: product.din || null,
                dosageForm: product.dosageForm || null,
                totalShipments: productShipments.length,
                activeShipments: productShipments.filter((s) => 
                    s.projectStatus && !['Completed', 'COMPLETED', 'Cancelled', 'CANCELLED'].includes(s.projectStatus)
                ).length,
                completedShipments: completedShipments.length,
                avgCycleTimeDays,
                topFabricator,
                topFabricatorCount,
                lastShipmentDate: lastShipment?.receivingDate || null,
            };
        }).filter((item) => item.totalShipments > 0); // Only show products with shipments
    }

    applyFilters(): void {
        const { searchTerm, dosageForm } = this.filterForm.value;
        let filtered = [...this.items()];

        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            filtered = filtered.filter(
                (item) =>
                    item.productName.toLowerCase().includes(term) ||
                    (item.din && item.din.toLowerCase().includes(term)),
            );
        }

        if (dosageForm) {
            filtered = filtered.filter((item) => item.dosageForm === dosageForm);
        }

        this.filteredItems.set(filtered);
    }

    clearFilters(): void {
        this.filterForm.reset();
    }

    formatDate(date: string): string {
        return new Date(date).toLocaleDateString('en-CA');
    }

    exportToCsv(): void {
        const items = this.filteredItems();
        const headers = [
            'Product Name',
            'DIN',
            'Dosage Form',
            'Total Shipments',
            'Active Shipments',
            'Completed Shipments',
            'Avg Cycle Time (days)',
            'Top Fabricator',
            'Top Fabricator Shipments',
            'Last Shipment Date',
        ];
        const rows = items.map((item) => [
            item.productName,
            item.din || '',
            item.dosageForm || '',
            item.totalShipments.toString(),
            item.activeShipments.toString(),
            item.completedShipments.toString(),
            item.avgCycleTimeDays?.toString() || '',
            item.topFabricator || '',
            item.topFabricatorCount.toString(),
            item.lastShipmentDate || '',
        ]);

        const csvContent = [headers, ...rows]
            .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(','))
            .join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `product-usage-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
        link.click();
        window.URL.revokeObjectURL(url);

        this.messageService.add({
            severity: 'success',
            summary: 'Export Complete',
            detail: `Exported ${items.length} products`,
        });
    }
}
