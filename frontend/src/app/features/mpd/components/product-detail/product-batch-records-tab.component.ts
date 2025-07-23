import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BatchRecordsService } from '@/app/core/services/batch-records.service';

@Component({
    selector: 'qc-product-batch-records-tab',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div class="p-6 border-b border-gray-200">
                <h3 class="text-xl font-semibold text-gray-800">Batch Records</h3>
                <p class="text-gray-600 mt-1">Manufacturing batch records for this product</p>
            </div>
            <div *ngIf="isLoading()" class="flex justify-center py-8">
                <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-lime-500"></div>
            </div>
            <div *ngIf="!isLoading()">
                <div *ngIf="batchRecords().length > 0; else noRecords" class="divide-y divide-gray-200">
                    <div *ngFor="let record of batchRecords()" class="p-6">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div class="md:col-span-2">
                                <h4 class="text-lg font-medium text-gray-900 mb-4">Batch Record Details</h4>
                                <pre class="bg-gray-50 p-3 rounded border text-sm whitespace-pre-wrap">{{
                                    record | json
                                }}</pre>
                            </div>
                        </div>
                    </div>
                </div>
                <ng-template #noRecords>
                    <div class="text-center py-8 text-gray-500">No batch records found for this product</div>
                </ng-template>
            </div>
        </div>
    `,
})
export class ProductBatchRecordsTabComponent implements OnInit {
    private batchRecordsService = inject(BatchRecordsService);

    @Input() productId!: string;

    isLoading = signal<boolean>(false);
    batchRecords = signal<any[]>([]);

    ngOnInit(): void {
        this.loadBatchRecords();
    }

    private loadBatchRecords() {
        this.isLoading.set(true);
        this.batchRecordsService.getByProductId(this.productId).subscribe({
            next: (records) => {
                this.batchRecords.set(Array.isArray(records) ? records : []);
                this.isLoading.set(false);
            },
            error: (error) => {
                console.error('Error loading batch records:', error);
                this.batchRecords.set([]);
                this.isLoading.set(false);
            },
        });
    }
}
