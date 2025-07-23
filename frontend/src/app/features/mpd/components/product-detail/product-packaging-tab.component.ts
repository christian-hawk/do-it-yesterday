import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PackagingComponentsService } from '@/app/core/services/packaging-components.service';

@Component({
    selector: 'qc-product-packaging-tab',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div class="p-6 border-b border-gray-200">
                <h3 class="text-xl font-semibold text-gray-800">Packaging Components</h3>
                <p class="text-gray-600 mt-1">Packaging materials and components for this product</p>
            </div>
            <div *ngIf="isLoading()" class="flex justify-center py-8">
                <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-lime-500"></div>
            </div>
            <div *ngIf="!isLoading()">
                <div *ngIf="packagingComponents().length > 0; else noComponents" class="divide-y divide-gray-200">
                    <div *ngFor="let component of packagingComponents()" class="p-6">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div class="md:col-span-2">
                                <h4 class="text-lg font-medium text-gray-900 mb-4">Component Details</h4>
                                <pre class="bg-gray-50 p-3 rounded border text-sm whitespace-pre-wrap">{{
                                    component | json
                                }}</pre>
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
    private packagingComponentsService = inject(PackagingComponentsService);

    @Input() productId!: string;

    isLoading = signal<boolean>(false);
    packagingComponents = signal<any[]>([]);

    ngOnInit(): void {
        this.loadPackagingComponents();
    }

    private loadPackagingComponents() {
        this.isLoading.set(true);
        this.packagingComponentsService.getByProductId(this.productId).subscribe({
            next: (components) => {
                this.packagingComponents.set(Array.isArray(components) ? components : []);
                this.isLoading.set(false);
            },
            error: (error) => {
                console.error('Error loading packaging components:', error);
                this.packagingComponents.set([]);
                this.isLoading.set(false);
            },
        });
    }
}
