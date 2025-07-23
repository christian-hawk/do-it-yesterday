import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SpecificationsService } from '@/app/core/services/specifications.service';

@Component({
    selector: 'qc-product-specifications-tab',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div class="p-6 border-b border-gray-200">
                <h3 class="text-xl font-semibold text-gray-800">Specifications</h3>
                <p class="text-gray-600 mt-1">Technical specifications for this product</p>
            </div>
            <div *ngIf="isLoading()" class="flex justify-center py-8">
                <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-lime-600"></div>
            </div>
            <div *ngIf="!isLoading() && specifications().length === 0" class="p-6 text-center text-gray-500">
                No specifications defined for this product
            </div>
            <div *ngIf="!isLoading() && specifications().length > 0" class="divide-y divide-gray-200">
                <div *ngFor="let spec of specifications()" class="p-6">
                    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <span class="text-xs font-medium text-gray-500">Specification Type</span>
                            <div class="text-gray-900">{{ spec.specificationType || 'Not specified' }}</div>
                        </div>
                        <div>
                            <span class="text-xs font-medium text-gray-500">Test Method</span>
                            <div class="text-gray-900">{{ spec.testMethod || 'Not specified' }}</div>
                        </div>
                        <div>
                            <span class="text-xs font-medium text-gray-500">Acceptance Criteria</span>
                            <div class="text-gray-900">{{ spec.acceptanceCriteria || 'Not specified' }}</div>
                        </div>
                    </div>
                    <div *ngIf="spec.additionalNotes" class="mt-4">
                        <span class="text-xs font-medium text-gray-500">Additional Notes</span>
                        <div class="text-gray-900 mt-1">{{ spec.additionalNotes }}</div>
                    </div>
                </div>
            </div>
        </div>
    `,
})
export class ProductSpecificationsTabComponent implements OnInit {
    @Input() productId!: string;

    private specificationsService = inject(SpecificationsService);

    specifications = signal<any[]>([]);
    isLoading = signal<boolean>(false);

    ngOnInit(): void {
        if (this.productId) {
            this.loadSpecifications();
        }
    }

    private loadSpecifications(): void {
        this.isLoading.set(true);

        this.specificationsService.getByProductId(this.productId).subscribe({
            next: (specifications) => {
                this.specifications.set(specifications);
                this.isLoading.set(false);
            },
            error: (error) => {
                console.error('Error loading specifications:', error);
                this.specifications.set([]);
                this.isLoading.set(false);
            },
        });
    }
}
