import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ProductPackagingComponentsComponent } from '../product-forms/sections/product-packaging-components.component';

@Component({
    selector: 'qc-product-packaging-tab',
    standalone: true,
    imports: [CommonModule, ProductPackagingComponentsComponent],
    template: `
        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div class="p-6 border-b border-gray-200">
                <h3 class="text-xl font-semibold text-gray-800">Packaging Components</h3>
                <p class="text-gray-600 mt-1">Packaging materials and components for this product</p>
            </div>
            <div class="p-6">
                <qc-product-packaging-components
                    [productId]="productId"
                    [readonly]="false"
                />
            </div>
        </div>
    `,
})
export class ProductPackagingTabComponent {
    @Input() productId!: string;
}
