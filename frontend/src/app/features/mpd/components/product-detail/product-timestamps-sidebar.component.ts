import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ProductResponseDto } from '@qc/shared/dto';

@Component({
    selector: 'qc-product-timestamps-sidebar',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6 mb-6">
            <h3 class="text-xl font-semibold text-gray-800 mb-4">Product Information</h3>

            <div class="space-y-4">
                <div>
                    <label class="block text-sm opacity-50 mb-1">Created At</label>
                    <div class="text-gray-900">{{ formatDateTime(product?.createdAt) }}</div>
                </div>
                <div>
                    <label class="block text-sm opacity-50 mb-1">Last Updated</label>
                    <div class="text-gray-900">{{ formatDateTime(product?.updatedAt) }}</div>
                </div>
                <div *ngIf="product?.lastUpdatedBy">
                    <label class="block text-sm opacity-50 mb-1">Updated By</label>
                    <div class="text-gray-900">{{ product?.lastUpdatedBy }}</div>
                </div>
                <div *ngIf="product?.mahOrganizationId">
                    <label class="block text-sm opacity-50 mb-1">MAH Organization</label>
                    <div class="text-gray-900">{{ product?.mahOrganizationId }}</div>
                </div>
            </div>
        </div>
    `,
})
export class ProductTimestampsSidebarComponent {
    @Input() product: ProductResponseDto | null = null;

    formatDateTime(dateString: Date | string | undefined): string {
        if (!dateString) return 'N/A';
        return new Date(dateString).toLocaleString('en-CA');
    }
}
