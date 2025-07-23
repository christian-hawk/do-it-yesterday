import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ProductTestingRequirementsService } from '@/app/core/services/product-testing-requirements.service';

@Component({
    selector: 'qc-product-testing-requirements-tab',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div class="p-6 border-b border-gray-200">
                <h3 class="text-xl font-semibold text-gray-800">Testing Requirements</h3>
                <p class="text-gray-600 mt-1">Quality control testing requirements for this product</p>
            </div>
            <div *ngIf="isLoading()" class="flex justify-center py-8">
                <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-lime-500"></div>
            </div>
            <div *ngIf="!isLoading()">
                <div *ngIf="testingRequirements().length > 0; else noRequirements" class="divide-y divide-gray-200">
                    <div *ngFor="let requirement of testingRequirements()" class="p-6">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label class="block text-sm mb-1">Testing Method</label>
                                <div class="text-gray-900">{{ requirement.testingMethod || 'Not specified' }}</div>
                            </div>
                            <div>
                                <label class="block text-sm mb-1">Testing Frequency</label>
                                <div class="text-gray-900">{{ requirement.testingFrequency || 'Not specified' }}</div>
                            </div>
                            <div>
                                <label class="block text-sm mb-1">Testing Location</label>
                                <div class="text-gray-900">{{ requirement.testingLocation || 'Not specified' }}</div>
                            </div>
                            <div>
                                <label class="block text-sm mb-1">Testing Contact ID</label>
                                <div class="text-gray-900">{{ requirement.testingContactId || 'Not specified' }}</div>
                            </div>
                            <div class="md:col-span-2">
                                <label class="block text-sm mb-1">Testing Requirements</label>
                                <div class="bg-gray-50 p-3 rounded border text-gray-900 whitespace-pre-wrap">
                                    {{ requirement.testingRequirements || 'Not specified' }}
                                </div>
                            </div>
                            <div class="md:col-span-2">
                                <label class="block text-sm mb-1">Acceptance Criteria</label>
                                <div class="bg-gray-50 p-3 rounded border text-gray-900 whitespace-pre-wrap">
                                    {{ requirement.acceptanceCriteria || 'Not specified' }}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <ng-template #noRequirements>
                    <div class="text-center py-8 text-gray-500">No testing requirements found for this product</div>
                </ng-template>
            </div>
        </div>
    `,
})
export class ProductTestingRequirementsTabComponent implements OnInit {
    private testingRequirementsService = inject(ProductTestingRequirementsService);

    @Input() productId!: string;

    isLoading = signal<boolean>(false);
    testingRequirements = signal<any[]>([]);

    ngOnInit(): void {
        this.loadTestingRequirements();
    }

    private loadTestingRequirements() {
        this.isLoading.set(true);
        this.testingRequirementsService.getByProductId(this.productId).subscribe({
            next: (requirements) => {
                this.testingRequirements.set(Array.isArray(requirements) ? requirements : []);
                this.isLoading.set(false);
            },
            error: (error) => {
                console.error('Error loading testing requirements:', error);
                this.testingRequirements.set([]);
                this.isLoading.set(false);
            },
        });
    }
}
