import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DeviationsService } from '@/app/core/services/deviations.service';

@Component({
    selector: 'qc-product-deviations-tab',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div class="p-6 border-b border-gray-200">
                <h3 class="text-xl font-semibold text-gray-800">Deviations</h3>
                <p class="text-gray-600 mt-1">Quality deviations for this product</p>
            </div>
            <div *ngIf="isLoading()" class="flex justify-center py-8">
                <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-lime-500"></div>
            </div>
            <div *ngIf="!isLoading()">
                <div *ngIf="deviations().length > 0; else noDeviations" class="divide-y divide-gray-200">
                    <div *ngFor="let deviation of deviations()" class="p-6">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div class="md:col-span-2">
                                <h4 class="text-lg font-medium text-gray-900 mb-4">Deviation Details</h4>
                                <pre class="bg-gray-50 p-3 rounded border text-sm whitespace-pre-wrap">{{
                                    deviation | json
                                }}</pre>
                            </div>
                        </div>
                    </div>
                </div>
                <ng-template #noDeviations>
                    <div class="text-center py-8 text-gray-500">No deviations found for this product</div>
                </ng-template>
            </div>
        </div>
    `,
})
export class ProductDeviationsTabComponent implements OnInit {
    private deviationsService = inject(DeviationsService);

    @Input() productId!: string;

    isLoading = signal<boolean>(false);
    deviations = signal<any[]>([]);

    ngOnInit(): void {
        this.loadDeviations();
    }

    private loadDeviations() {
        this.isLoading.set(true);
        this.deviationsService.getByProductId(this.productId).subscribe({
            next: (deviations) => {
                this.deviations.set(Array.isArray(deviations) ? deviations : []);
                this.isLoading.set(false);
            },
            error: (error) => {
                console.error('Error loading deviations:', error);
                this.deviations.set([]);
                this.isLoading.set(false);
            },
        });
    }
}
