import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ProductResponseDto } from '@qc/shared/dto';

@Component({
    selector: 'qc-product-information-section',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6 mb-8">
            <h2 class="text-xl font-bold mb-6">Product Information</h2>
            <div *ngIf="product; else noData">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label class="block opacity-50 mb-1">Product Name</label>
                        <div class="">{{ product.productName || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block opacity-50 mb-1">Alternate Name</label>
                        <div class="">{{ product.alternateName || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block opacity-50 mb-1">Client Product Number</label>
                        <div class="">{{ product.clientProductNumber || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block opacity-50 mb-1">Product Item Code</label>
                        <div class="">{{ product.productItemCode || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block opacity-50 mb-1">Size</label>
                        <div class="">
                            <span *ngIf="product.size">{{ product.size }} {{ product.sizeUnit }}</span>
                            <span *ngIf="!product.size">Not specified</span>
                        </div>
                    </div>
                    <div>
                        <label class="block opacity-50 mb-1">Dosage Form</label>
                        <div class="">{{ product.dosageForm || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block opacity-50 mb-1">Schedule</label>
                        <div class="">{{ product.schedule || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block opacity-50 mb-1">DIN</label>
                        <div class="">{{ product.din || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block opacity-50 mb-1">NPN</label>
                        <div class="">{{ product.npn || 'Not specified' }}</div>
                    </div>
                    <div class="md:col-span-2">
                        <label class="block opacity-50 mb-1">Active Ingredients</label>
                        <div class="">{{ product.activeIngredients || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block opacity-50 mb-1">Shelf Life (Months)</label>
                        <div class="">{{ product.shelfLifeMonths || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block opacity-50 mb-1">UPC/GTIN</label>
                        <div class="">{{ product.upcGtin || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block opacity-50 mb-1">PICS Status</label>
                        <div class="">{{ product.picsStatus || 'N/A' }}</div>
                    </div>
                    <div>
                        <label class="block opacity-50 mb-1">MRA Status</label>
                        <div class="">{{ product.mraStatus || 'N/A' }}</div>
                    </div>
                </div>
            </div>
            <ng-template #noData>
                <div class="text-gray-500 text-center py-4">Loading product information...</div>
            </ng-template>
        </div>
    `,
})
export class ProductInformationSectionComponent {
    @Input() product!: ProductResponseDto;
}
