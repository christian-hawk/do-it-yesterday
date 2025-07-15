import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { catchError } from 'rxjs/operators';
import { of } from 'rxjs';
import { ClientRecordsService } from '../../../../core/services/client-records.service';
import { ProductResponseDto } from '@qc/shared';
import { ProductOrganizationRoleManagerComponent } from './product-organization-role-manager.component';

@Component({
    selector: 'qc-products-tab',
    standalone: true,
    imports: [CommonModule, ProductOrganizationRoleManagerComponent],
    template: `
        <div class="space-y-6">
            <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc overflow-hidden">
                <div class="p-6 border-b border-gray-200">
                    <h3 class="text-xl font-semibold text-gray-800">Products</h3>
                </div>
                <div *ngIf="isLoading()" class="flex justify-center py-8">
                    <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-lime-500"></div>
                </div>
                <div *ngIf="!isLoading()" class="overflow-x-auto">
                    <table class="w-full" *ngIf="products().length > 0; else noProducts">
                        <thead class="bg-gray-50">
                            <tr>
                                <th
                                    class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                                >
                                    Product Name
                                </th>
                                <th
                                    class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                                >
                                    Alternate Name
                                </th>
                                <th
                                    class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                                >
                                    Launch Notes
                                </th>
                                <th
                                    class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                                >
                                    Discontinuation Notes
                                </th>
                                <th
                                    class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                                >
                                    Actions
                                </th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-gray-200">
                            <tr *ngFor="let product of products()">
                                <td class="px-6 py-4 font-medium text-gray-900">{{ product.productName }}</td>
                                <td class="px-6 py-4 text-gray-500">{{ product.alternateName || '-' }}</td>
                                <td class="px-6 py-4 text-gray-500">{{ product.approvalLaunchNotes || '-' }}</td>
                                <td class="px-6 py-4 text-gray-500">{{ product.discontinuationNotes || '-' }}</td>
                                <td class="px-6 py-4">
                                    <button
                                        type="button"
                                        (click)="toggleProductDetails(product.id)"
                                        class="text-blue-600 hover:text-blue-800 text-sm font-medium"
                                    >
                                        {{ expandedProducts().has(product.id) ? 'Hide' : 'Show' }} Organizations
                                    </button>
                                </td>
                            </tr>
                            <tr *ngFor="let product of products()" [class.hidden]="!expandedProducts().has(product.id)">
                                <td colspan="5" class="px-6 py-4 bg-gray-50">
                                    <qc-product-organization-role-manager
                                        [productId]="product.id"
                                        [clientRecordId]="clientRecordId"
                                    >
                                    </qc-product-organization-role-manager>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                    <ng-template #noProducts>
                        <div class="text-center py-8 text-gray-500">No products found for this client record</div>
                    </ng-template>
                </div>
            </div>
        </div>
    `,
})
export class ProductsTabComponent implements OnInit {
    private clientRecordsService = inject(ClientRecordsService);

    @Input() clientRecordId!: string;

    isLoading = signal<boolean>(false);
    products = signal<ProductResponseDto[]>([]);
    expandedProducts = signal<Set<string>>(new Set());

    ngOnInit(): void {
        this.loadProducts();
    }

    private loadProducts(): void {
        if (!this.clientRecordId) {
            return;
        }

        this.isLoading.set(true);

        this.clientRecordsService.getProductsForClient(this.clientRecordId).subscribe({
            next: (products) => {
                this.products.set(Array.isArray(products) ? products : []);
                this.isLoading.set(false);
            },
            error: (error) => {
                console.error('Error loading products:', error);
                this.products.set([]);
                this.isLoading.set(false);
            },
        });
    }

    toggleProductDetails(productId: string): void {
        const expanded = this.expandedProducts();
        const newExpanded = new Set(expanded);

        if (newExpanded.has(productId)) {
            newExpanded.delete(productId);
        } else {
            newExpanded.add(productId);
        }

        this.expandedProducts.set(newExpanded);
    }
}
