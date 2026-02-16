import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { ToastModule } from 'primeng/toast';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { HeaderComponent } from '@/app/shared/components';
import { ProductService } from '@/app/core/services';
import { ProductTestingRequirementsService } from '@/app/core/services/product-testing-requirements.service';
import { ProductResponseDto } from '@qc/shared';
import { firstValueFrom } from 'rxjs';

interface ProductWithTestingInfo extends ProductResponseDto {
    testingOrganizations?: any[];
    sampleRequirements?: any[];
    testingRequirements?: any[];
    loadingDetails?: boolean;
}

@Component({
    selector: 'qc-product-testing-requirements',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        ButtonModule,
        TableModule,
        InputTextModule,
        ToastModule,
        TagModule,
        TooltipModule,
        RouterLink,
        HeaderComponent,
    ],
    providers: [MessageService],
    template: `
        <qc-header title="Product Testing Requirements Report">
            <div class="flex gap-4">
                <p-button
                    label="Refresh"
                    icon="pi pi-refresh"
                    (click)="loadData()"
                    [loading]="loading()"
                />
            </div>
        </qc-header>

        <div class="p-10">
            <!-- Filters -->
            <div class="border border-neutral-150 rounded-lg overflow-hidden shadow-qc bg-white mb-6">
                <div class="p-6">
                    <form [formGroup]="filterForm">
                        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div class="md:col-span-2">
                                <label class="text-xs text-gray-500 mb-1 block">Search</label>
                                <input
                                    type="text"
                                    pInputText
                                    placeholder="Search by product name, DIN, or NPN..."
                                    class="w-full"
                                    formControlName="searchTerm"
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
                </div>
            </div>

            <!-- Data Table -->
            <div class="border border-neutral-150 rounded-lg overflow-hidden shadow-qc bg-white">
                <div class="p-6">
                    <p-table
                        [value]="filteredProducts()"
                        [paginator]="true"
                        [rows]="10"
                        [rowsPerPageOptions]="[10, 25, 50]"
                        [showCurrentPageReport]="true"
                        currentPageReportTemplate="Showing {first} to {last} of {totalRecords} products"
                        styleClass="p-datatable-sm"
                        responsiveLayout="scroll"
                        [loading]="loading()"
                        dataKey="id"
                        [expandedRowKeys]="expandedRows"
                    >
                        <ng-template pTemplate="header">
                            <tr>
                                <th style="width: 50px"></th>
                                <th pSortableColumn="productName">Product <p-sortIcon field="productName" /></th>
                                <th style="width: 100px">DIN</th>
                                <th style="width: 100px">NPN</th>
                                <th style="width: 120px">Dosage Form</th>
                                <th style="width: 80px">Actions</th>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="body" let-product let-expanded="expanded">
                            <tr>
                                <td>
                                    <p-button
                                        type="button"
                                        pRipple
                                        [pRowToggler]="product"
                                        [icon]="expanded ? 'pi pi-chevron-down' : 'pi pi-chevron-right'"
                                        variant="text"
                                        severity="secondary"
                                        size="small"
                                        (click)="loadProductDetails(product)"
                                    />
                                </td>
                                <td>
                                    <a
                                        [routerLink]="['/mpd/products', product.id]"
                                        class="text-lime-600 hover:underline font-medium"
                                    >
                                        {{ product.productName }}
                                    </a>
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
                                    @if (product.dosageForm) {
                                        <span class="px-2 py-0.5 bg-gray-100 text-gray-700 text-xs rounded">
                                            {{ product.dosageForm }}
                                        </span>
                                    } @else {
                                        <span class="text-gray-300">—</span>
                                    }
                                </td>
                                <td>
                                    <p-button
                                        icon="pi pi-external-link"
                                        variant="text"
                                        severity="secondary"
                                        size="small"
                                        [routerLink]="['/mpd/products', product.id]"
                                        [pTooltip]="'View product'"
                                    />
                                </td>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="rowexpansion" let-product>
                            <tr>
                                <td colspan="6" class="p-0">
                                    <div class="p-6 bg-gray-50">
                                        @if (product.loadingDetails) {
                                            <div class="flex items-center justify-center py-8">
                                                <i class="pi pi-spinner pi-spin text-2xl text-gray-400"></i>
                                                <span class="ml-2 text-gray-500">Loading testing requirements...</span>
                                            </div>
                                        } @else {
                                            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                                <!-- Testing Organizations -->
                                                <div class="bg-white p-4 rounded-lg border border-neutral-150">
                                                    <h4 class="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                                                        <i class="pi pi-building text-blue-500"></i>
                                                        Testing Laboratories
                                                    </h4>
                                                    @if (product.testingOrganizations && product.testingOrganizations.length > 0) {
                                                        <div class="space-y-2">
                                                            @for (org of product.testingOrganizations; track org.id) {
                                                                <div class="p-3 bg-gray-50 rounded border border-gray-100">
                                                                    <div class="font-medium text-sm">{{ org.organizationName }}</div>
                                                                    @if (org.address) {
                                                                        <div class="text-xs text-gray-500 mt-1">{{ org.address }}</div>
                                                                    }
                                                                    @if (org.country) {
                                                                        <div class="text-xs text-gray-400">{{ org.country }}</div>
                                                                    }
                                                                </div>
                                                            }
                                                        </div>
                                                    } @else {
                                                        <p class="text-gray-400 text-sm">No testing laboratories assigned</p>
                                                    }
                                                </div>

                                                <!-- Sample Requirements -->
                                                <div class="bg-white p-4 rounded-lg border border-neutral-150">
                                                    <h4 class="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                                                        <i class="pi pi-flask text-purple-500"></i>
                                                        Sample Requirements
                                                    </h4>
                                                    @if (product.sampleRequirements && product.sampleRequirements.length > 0) {
                                                        <div class="overflow-x-auto">
                                                            <table class="w-full text-sm">
                                                                <thead>
                                                                    <tr class="border-b">
                                                                        <th class="text-left py-2 text-gray-500 font-medium">Type</th>
                                                                        <th class="text-left py-2 text-gray-500 font-medium">Qty</th>
                                                                        <th class="text-left py-2 text-gray-500 font-medium">Notes</th>
                                                                    </tr>
                                                                </thead>
                                                                <tbody>
                                                                    @for (req of product.sampleRequirements; track req.id) {
                                                                        <tr class="border-b border-gray-50">
                                                                            <td class="py-2">{{ req.sampleType || 'General' }}</td>
                                                                            <td class="py-2">{{ req.quantity || '—' }}</td>
                                                                            <td class="py-2 text-xs text-gray-500">{{ req.notes || '—' }}</td>
                                                                        </tr>
                                                                    }
                                                                </tbody>
                                                            </table>
                                                        </div>
                                                    } @else {
                                                        <p class="text-gray-400 text-sm">No sample requirements configured</p>
                                                    }
                                                </div>

                                                <!-- Testing Requirements -->
                                                <div class="bg-white p-4 rounded-lg border border-neutral-150 lg:col-span-2">
                                                    <h4 class="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                                                        <i class="pi pi-list-check text-emerald-500"></i>
                                                        Testing Requirements
                                                    </h4>
                                                    @if (product.testingRequirements && product.testingRequirements.length > 0) {
                                                        <div class="overflow-x-auto">
                                                            <table class="w-full text-sm">
                                                                <thead>
                                                                    <tr class="border-b">
                                                                        <th class="text-left py-2 text-gray-500 font-medium">Method</th>
                                                                        <th class="text-left py-2 text-gray-500 font-medium">Description</th>
                                                                        <th class="text-left py-2 text-gray-500 font-medium">Specification</th>
                                                                        <th class="text-left py-2 text-gray-500 font-medium">Revision</th>
                                                                        <th class="text-left py-2 text-gray-500 font-medium">Identity</th>
                                                                        <th class="text-left py-2 text-gray-500 font-medium">Confirmatory</th>
                                                                        <th class="text-left py-2 text-gray-500 font-medium">Release</th>
                                                                        <th class="text-left py-2 text-gray-500 font-medium">Full</th>
                                                                        <th class="text-left py-2 text-gray-500 font-medium">Required</th>
                                                                    </tr>
                                                                </thead>
                                                                <tbody>
                                                                    @for (req of product.testingRequirements; track req.id) {
                                                                        <tr class="border-b border-gray-50 align-top">
                                                                            <td class="py-2 pr-4 font-medium">{{ req.testMethod || '—' }}</td>
                                                                            <td class="py-2 pr-4">{{ req.testDescription || '—' }}</td>
                                                                            <td class="py-2 pr-4 text-xs text-gray-600 whitespace-pre-wrap">{{ req.testSpecifications || '—' }}</td>
                                                                            <td class="py-2 pr-4">{{ req.testRevision || '—' }}</td>
                                                                            <td class="py-2 pr-4">{{ req.isIdentity ? 'Yes' : 'No' }}</td>
                                                                            <td class="py-2 pr-4">{{ req.isConfirmatory ? 'Yes' : 'No' }}</td>
                                                                            <td class="py-2 pr-4">{{ req.isRelease ? 'Yes' : 'No' }}</td>
                                                                            <td class="py-2 pr-4">{{ req.isFull ? 'Yes' : 'No' }}</td>
                                                                            <td class="py-2">
                                                                                <p-tag
                                                                                    [value]="req.isRequired ? 'Required' : 'Optional'"
                                                                                    [severity]="req.isRequired ? 'info' : 'secondary'"
                                                                                    styleClass="text-xs"
                                                                                />
                                                                            </td>
                                                                        </tr>
                                                                    }
                                                                </tbody>
                                                            </table>
                                                        </div>
                                                    } @else {
                                                        <p class="text-gray-400 text-sm">No testing requirements configured</p>
                                                    }
                                                </div>
                                            </div>
                                        }
                                    </div>
                                </td>
                            </tr>
                        </ng-template>

                        <ng-template pTemplate="emptymessage">
                            <tr>
                                <td colspan="6" class="text-center py-12">
                                    <div class="text-gray-500">
                                        <i class="pi pi-box text-4xl mb-3 block"></i>
                                        <p class="text-lg font-medium">No products found</p>
                                        <p class="text-sm mt-1">Try adjusting your search</p>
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
export class ProductTestingRequirementsComponent implements OnInit {
    private productService = inject(ProductService);
    private productTestingRequirementsService = inject(ProductTestingRequirementsService);
    private messageService = inject(MessageService);
    private fb = inject(FormBuilder);

    products = signal<ProductWithTestingInfo[]>([]);
    filteredProducts = signal<ProductWithTestingInfo[]>([]);
    loading = signal(false);
    filterForm: FormGroup;
    expandedRows: { [key: string]: boolean } = {};

    constructor() {
        this.filterForm = this.fb.group({
            searchTerm: [''],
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
                this.products.set(data.map((p) => ({ ...p, loadingDetails: false })));
                this.applyFilters();
                this.loading.set(false);
            },
            error: (error: unknown) => {
                console.error('Error loading products:', error);
                let errorMessage = 'Failed to load products';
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

    async loadProductDetails(product: ProductWithTestingInfo): Promise<void> {
        if (product.testingOrganizations !== undefined) {
            return; // Already loaded
        }

        product.loadingDetails = true;

        try {
            const [testers, testingRequirements] = await Promise.all([
                this.productService.getTesterOrganizationsForProduct(product.id),
                firstValueFrom(this.productTestingRequirementsService.getByProductId(product.id)),
            ]);

            product.testingOrganizations = testers || [];
            product.sampleRequirements = []; // Would need API endpoint
            const arr = Array.isArray(testingRequirements) ? testingRequirements : [];
            product.testingRequirements = arr.filter((r: any) => !r.status || r.status === 'Complete');
        } catch (error) {
            console.error('Error loading product details:', error);
            product.testingOrganizations = [];
            product.sampleRequirements = [];
            product.testingRequirements = [];
        } finally {
            product.loadingDetails = false;
        }
    }

    applyFilters(): void {
        const { searchTerm } = this.filterForm.value;
        let filtered = [...this.products()];

        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            filtered = filtered.filter(
                (p) =>
                    (p.productName || '').toLowerCase().includes(term) ||
                    (p.din || '').toLowerCase().includes(term) ||
                    (p.npn || '').toLowerCase().includes(term) ||
                    (p.clientProductNumber || '').toLowerCase().includes(term),
            );
        }

        this.filteredProducts.set(filtered);
    }

    clearFilters(): void {
        this.filterForm.reset();
    }
}






