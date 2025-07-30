import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
    ProductPackagingComponentsService,
    ProductPackagingComponent,
} from '@/app/core/services/product-packaging-components.service';

@Component({
    selector: 'qc-product-packaging-tab',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div *ngIf="isLoading()" class="flex justify-center py-8">
                <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-lime-500"></div>
            </div>
            <div *ngIf="!isLoading()">
                <div *ngIf="components().length > 0; else noComponents" class="divide-y divide-gray-200">
                    <div *ngFor="let component of components()" class="p-6">
                        <div class="mb-4">
                            <h4 class="text-lg font-semibold text-gray-900">{{ component.componentType }}</h4>
                            <div class="flex gap-4 mt-2">
                                <span
                                    *ngIf="component.isCurrentVersion"
                                    class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800"
                                >
                                    Current Version
                                </span>
                            </div>
                        </div>

                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label class="block text-sm font-medium text-gray-700 mb-1">Component Code</label>
                                <div class="text-gray-900">{{ component.componentNumberCode }}</div>
                            </div>
                            <div *ngIf="component.revision">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Revision</label>
                                <div class="text-gray-900">{{ component.revision }}</div>
                            </div>
                            <div *ngIf="component.revisionDate">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Revision Date</label>
                                <div class="text-gray-900">{{ component.revisionDate | date: 'mediumDate' }}</div>
                            </div>
                            <div *ngIf="component.qaReviewDate">
                                <label class="block text-sm font-medium text-gray-700 mb-1">QA Review Date</label>
                                <div class="text-gray-900">{{ component.qaReviewDate | date: 'mediumDate' }}</div>
                            </div>
                            <div *ngIf="component.upcGtin">
                                <label class="block text-sm font-medium text-gray-700 mb-1">UPC/GTIN</label>
                                <div class="text-gray-900">{{ component.upcGtin }}</div>
                            </div>
                            <div *ngIf="component.specificationId">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Specification ID</label>
                                <div class="text-gray-900">{{ component.specificationId }}</div>
                            </div>
                            <div *ngIf="component.description" class="md:col-span-2">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Description</label>
                                <div class="bg-gray-50 p-3 rounded border border-gray-200 whitespace-pre-wrap">
                                    {{ component.description }}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <ng-template #noComponents>
                    <div class="text-center py-8 text-gray-500">No packaging components found for this product</div>
                </ng-template>
            </div>
        </div>
    `,
})
export class ProductPackagingTabComponent implements OnInit {
    @Input() productId!: string;

    private packagingComponentsService = inject(ProductPackagingComponentsService);

    isLoading = signal<boolean>(false);
    components = signal<ProductPackagingComponent[]>([]);

    ngOnInit(): void {
        this.loadComponents();
    }

    private loadComponents() {
        this.isLoading.set(true);
        this.packagingComponentsService.getByProductId(this.productId).subscribe({
            next: (components) => {
                this.components.set(Array.isArray(components) ? components : []);
                this.isLoading.set(false);
            },
            error: (error) => {
                console.error('Error loading packaging components:', error);
                this.components.set([]);
                this.isLoading.set(false);
            },
        });
    }
}
