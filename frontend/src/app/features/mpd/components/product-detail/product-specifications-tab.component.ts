import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { finalize } from 'rxjs/operators';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ProductSpecificationsService, ProductSpecification } from '@/app/core/services/product-specifications.service';

@Component({
    selector: 'qc-product-specifications-tab',
    standalone: true,
    imports: [CommonModule, ToastModule],
    providers: [MessageService],
    template: `
        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div *ngIf="isLoading()" class="flex justify-center py-8">
                <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-lime-500"></div>
            </div>
            <div *ngIf="!isLoading()">
                <div *ngIf="specifications().length > 0; else noSpecifications" class="divide-y divide-gray-200">
                    <div *ngFor="let spec of specifications()" class="p-6">
                        <div class="mb-4 flex justify-between items-start">
                            <div>
                            <h4 class="text-lg font-semibold text-gray-900">{{ spec.specificationType }}</h4>
                            <div class="flex gap-4 mt-2">
                                <span
                                    *ngIf="spec.isCurrentVersion"
                                    class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800"
                                >
                                    Current Version
                                </span>
                                <span
                                    *ngIf="spec.isMaster"
                                    class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800"
                                >
                                    Master
                                </span>
                                <span
                                    *ngIf="spec.regulatoryReviewRequired"
                                    class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-800"
                                >
                                    Regulatory Review Required
                                </span>
                                </div>
                            </div>
                            <div class="flex gap-2">
                                <button
                                    *ngIf="spec.filePathOrReference"
                                    (click)="downloadDocument(spec.id)"
                                    class="px-3 py-1.5 text-sm bg-lime-500 hover:bg-lime-600 text-white rounded-lg transition-colors flex items-center gap-1"
                                    [disabled]="downloadingSpecId() === spec.id"
                                >
                                    <span *ngIf="downloadingSpecId() === spec.id" class="animate-spin">⟳</span>
                                    <span *ngIf="downloadingSpecId() !== spec.id">⬇</span>
                                    Download
                                </button>
                            </div>
                        </div>

                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label class="block text-sm font-medium text-gray-700 mb-1">Document Number</label>
                                <div class="text-gray-900">{{ spec.documentNumber }}</div>
                            </div>
                            <div *ngIf="spec.revision">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Revision</label>
                                <div class="text-gray-900">{{ spec.revision }}</div>
                            </div>
                            <div *ngIf="spec.revisionDate">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Revision Date</label>
                                <div class="text-gray-900">{{ spec.revisionDate | date: 'mediumDate' }}</div>
                            </div>
                            <div *ngIf="spec.effectiveDate">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Effective Date</label>
                                <div class="text-gray-900">{{ spec.effectiveDate | date: 'mediumDate' }}</div>
                            </div>
                            <div *ngIf="spec.relatedSpecQty">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Related Quantity</label>
                                <div class="text-gray-900">{{ spec.relatedSpecQty }}</div>
                            </div>
                            <div *ngIf="spec.sourceOrganizationId">
                                <label class="block text-sm font-medium text-gray-700 mb-1"
                                    >Source Organization ID</label
                                >
                                <div class="text-gray-900">{{ spec.sourceOrganizationId }}</div>
                            </div>
                            <div *ngIf="spec.description" class="md:col-span-2">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Description</label>
                                <div class="bg-gray-50 p-3 rounded border border-gray-200 whitespace-pre-wrap">
                                    {{ spec.description }}
                                </div>
                            </div>
                            <div *ngIf="spec.filePathOrReference" class="md:col-span-2">
                                <label class="block text-sm font-medium text-gray-700 mb-1">File Path/Reference</label>
                                <div class="bg-gray-50 p-3 rounded border border-gray-200">
                                    {{ spec.filePathOrReference }}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <ng-template #noSpecifications>
                    <div class="text-center py-8 text-gray-500">No specifications found for this product</div>
                </ng-template>
            </div>
        </div>

        <p-toast position="bottom-right" />
    `,
})
export class ProductSpecificationsTabComponent implements OnInit {
    @Input() productId!: string;

    private specificationsService = inject(ProductSpecificationsService);
    private messageService = inject(MessageService);

    isLoading = signal<boolean>(false);
    specifications = signal<ProductSpecification[]>([]);
    downloadingSpecId = signal<string | null>(null);

    ngOnInit(): void {
        this.loadSpecifications();
    }

    private loadSpecifications() {
        this.isLoading.set(true);
        this.specificationsService.getByProductId(this.productId).subscribe({
            next: (specifications) => {
                this.specifications.set(Array.isArray(specifications) ? specifications : []);
                this.isLoading.set(false);
            },
            error: (error) => {
                console.error('Error loading specifications:', error);
                this.specifications.set([]);
                this.isLoading.set(false);
            },
        });
    }

    downloadDocument(specificationId: string): void {
        this.downloadingSpecId.set(specificationId);
        this.specificationsService
            .getDownloadUrl(specificationId)
            .pipe(finalize(() => this.downloadingSpecId.set(null)))
            .subscribe({
                next: (response) => {
                    // Open the signed URL in a new tab
                    window.open(response.url, '_blank');
                },
                error: (error) => {
                    console.error('Error getting download URL:', error);
                    this.messageService.add({
                        severity: 'error',
                        summary: 'Download Failed',
                        detail: 'Failed to download document. Please try again.',
                    });
                },
            });
    }
}
