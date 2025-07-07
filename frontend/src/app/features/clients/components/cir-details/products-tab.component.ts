import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { catchError } from 'rxjs/operators';
import { of } from 'rxjs';
import { ClientRecordsService } from '../../../../core/services/client-records.service';
import { ProductResponseDto } from '@qc/shared';

@Component({
    selector: 'qc-products-tab',
    standalone: true,
    imports: [CommonModule],
    template: `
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
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                Product Name
                            </th>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                Alternate Name
                            </th>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                Launch Notes
                            </th>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                Discontinuation Notes
                            </th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-gray-200">
                        <tr *ngFor="let product of products()">
                            <td class="px-6 py-4  font-medium text-gray-900">{{ product.productName }}</td>
                            <td class="px-6 py-4  text-gray-500">{{ product.alternateName || '-' }}</td>
                            <td class="px-6 py-4  text-gray-500">{{ product.approvalLaunchNotes || '-' }}</td>
                            <td class="px-6 py-4  text-gray-500">{{ product.discontinuationNotes || '-' }}</td>
                        </tr>
                    </tbody>
                </table>
                <ng-template #noProducts>
                    <div class="text-center py-8 text-gray-500">No products found for this client record</div>
                </ng-template>
            </div>
        </div>
    `,
})
export class ProductsTabComponent implements OnInit {
    private clientRecordsService = inject(ClientRecordsService);

    @Input() clientRecordId!: string;

    isLoading = signal<boolean>(false);
    products = signal<ProductResponseDto[]>([]);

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
}
