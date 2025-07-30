import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BatchRecordsService, BatchRecordsResponseDto } from '@/app/core/services/batch-records.service';

@Component({
    selector: 'qc-product-batch-records-tab',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="border border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div>
                <div *ngIf="batchRecords().length === 0" class="text-center py-8 text-gray-500">
                    No batch records found for this product.
                </div>
                <div *ngIf="batchRecords().length > 0" class="divide-y divide-gray-200">
                    <div *ngFor="let record of batchRecords()" class="p-6">
                        <div class="mb-4">
                            <h4 class="text-lg font-semibold text-gray-900">
                                Batch {{ record.batchNumber || 'Unknown' }}
                            </h4>
                            <div class="flex gap-4 mt-2">
                                <span
                                    *ngIf="record.status"
                                    class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                                    [class]="getStatusClass(record.status)"
                                >
                                    {{ record.status }}
                                </span>
                            </div>
                        </div>

                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div *ngIf="record.batchNumber">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Batch Number</label>
                                <div class="text-gray-900">{{ record.batchNumber }}</div>
                            </div>
                            <div *ngIf="record.quantity">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Quantity</label>
                                <div class="text-gray-900">{{ record.quantity }}</div>
                            </div>
                            <div *ngIf="record.manufactureDate">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Manufacture Date</label>
                                <div class="text-gray-900">{{ record.manufactureDate | date: 'mediumDate' }}</div>
                            </div>
                            <div *ngIf="record.expiryDate">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Expiry Date</label>
                                <div class="text-gray-900">{{ record.expiryDate | date: 'mediumDate' }}</div>
                            </div>
                            <div *ngIf="record.releasedDate">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Released Date</label>
                                <div class="text-gray-900">{{ record.releasedDate | date: 'mediumDate' }}</div>
                            </div>
                            <div *ngIf="record.qcOfficerId">
                                <label class="block text-sm font-medium text-gray-700 mb-1">QC Officer ID</label>
                                <div class="text-gray-900">{{ record.qcOfficerId }}</div>
                            </div>
                            <div *ngIf="record.releaseNotes" class="md:col-span-2">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Release Notes</label>
                                <div class="bg-gray-50 p-3 rounded border border-gray-200 whitespace-pre-wrap">
                                    {{ record.releaseNotes }}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `,
})
export class ProductBatchRecordsTabComponent implements OnInit {
    private batchRecordsService = inject(BatchRecordsService);

    @Input() productId!: string;

    isLoading = signal<boolean>(false);
    batchRecords = signal<BatchRecordsResponseDto[]>([]);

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

    getStatusClass(status: string): string {
        switch (status?.toLowerCase()) {
            case 'released':
                return 'bg-green-100 text-green-800';
            case 'pending':
                return 'bg-yellow-100 text-yellow-800';
            case 'rejected':
                return 'bg-red-100 text-red-800';
            case 'hold':
                return 'bg-orange-100 text-orange-800';
            default:
                return 'bg-gray-100 text-gray-800';
        }
    }
}
