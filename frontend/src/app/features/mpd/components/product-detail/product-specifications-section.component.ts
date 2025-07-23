import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ProductResponseDto } from '@qc/shared/dto';

@Component({
    selector: 'qc-product-specifications-section',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6 mb-8">
            <h2 class="text-xl font-bold mb-6">Storage & Specifications</h2>
            <div *ngIf="product; else noData">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div class="md:col-span-2">
                        <label class="block opacity-50 mb-1">Labelled Storage Conditions</label>
                        <div class="">{{ product.labelledStorageConditions || 'Not specified' }}</div>
                    </div>
                    <div class="md:col-span-2">
                        <label class="block opacity-50 mb-1">Batch Sizes</label>
                        <div class="">{{ product.batchSizes || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block opacity-50 mb-1">Is Reworked</label>
                        <div class="">{{ product.isReworked ? 'Yes' : 'No' }}</div>
                    </div>
                    <div *ngIf="product.isReworked">
                        <label class="block opacity-50 mb-1">Rework Details</label>
                        <div class="">{{ product.reworkDetails || 'Not specified' }}</div>
                    </div>
                    <div *ngIf="product.onHoldDetails" class="md:col-span-2">
                        <label class="block opacity-50 mb-1">On Hold Details</label>
                        <div class="bg-yellow-50 p-3 rounded border">{{ product.onHoldDetails }}</div>
                    </div>
                </div>
            </div>
            <ng-template #noData>
                <div class="text-gray-500 text-center py-4">Loading specifications...</div>
            </ng-template>
        </div>
    `,
})
export class ProductSpecificationsSectionComponent {
    @Input() product!: ProductResponseDto;
}
