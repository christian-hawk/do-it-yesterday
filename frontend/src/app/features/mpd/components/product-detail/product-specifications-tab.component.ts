import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ProductSpecificationsComponent } from '../product-forms/sections/product-specifications.component';

@Component({
    selector: 'qc-product-specifications-tab',
    standalone: true,
    imports: [CommonModule, ProductSpecificationsComponent],
    template: `
        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div class="p-6 border-b border-gray-200">
                <h3 class="text-xl font-semibold text-gray-800">Specifications</h3>
                <p class="text-gray-600 mt-1">Technical specifications and documentation for this product</p>
            </div>
            <div class="p-6">
                <qc-product-specifications
                    [productId]="productId"
                    [readonly]="false"
                />
            </div>
        </div>
    `,
})
export class ProductSpecificationsTabComponent {
    @Input() productId!: string;
}
