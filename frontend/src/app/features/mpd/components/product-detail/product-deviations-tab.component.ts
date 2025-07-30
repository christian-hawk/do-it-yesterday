import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DeviationsService, DeviationsResponseDto } from '@/app/core/services/deviations.service';

@Component({
    selector: 'qc-product-deviations-tab',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="border border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div *ngIf="isLoading()" class="flex justify-center py-8">
                <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-lime-500"></div>
            </div>
            <div *ngIf="!isLoading()">
                <div *ngIf="deviations().length === 0" class="text-center py-8 text-gray-500">
                    No deviations found for this product.
                </div>
                <div *ngIf="deviations().length > 0" class="divide-y divide-gray-200">
                    <div *ngFor="let deviation of deviations()" class="p-6">
                        <div class="mb-4">
                            <h4 class="text-lg font-semibold text-gray-900">
                                {{ deviation.deviationNumber || 'Unknown' }}
                            </h4>
                            <div class="flex gap-4 mt-2">
                                <span
                                    *ngIf="deviation.status"
                                    class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                                    [class]="getStatusClass(deviation.status)"
                                >
                                    {{ deviation.status }}
                                </span>
                            </div>
                        </div>

                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div *ngIf="deviation.deviationNumber">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Deviation Number</label>
                                <div class="text-gray-900">{{ deviation.deviationNumber }}</div>
                            </div>
                            <div *ngIf="deviation.status">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Status</label>
                                <div class="text-gray-900">{{ deviation.status }}</div>
                            </div>
                            <div *ngIf="deviation.dateOpened">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Date Opened</label>
                                <div class="text-gray-900">{{ deviation.dateOpened | date: 'mediumDate' }}</div>
                            </div>
                            <div *ngIf="deviation.dateClosed">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Date Closed</label>
                                <div class="text-gray-900">{{ deviation.dateClosed | date: 'mediumDate' }}</div>
                            </div>
                            <div *ngIf="deviation.description" class="md:col-span-2">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Description</label>
                                <div class="bg-gray-50 p-3 rounded border border-gray-200 whitespace-pre-wrap">
                                    {{ deviation.description }}
                                </div>
                            </div>
                            <div *ngIf="deviation.referenceNote" class="md:col-span-2">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Reference Note</label>
                                <div class="bg-gray-50 p-3 rounded border border-gray-200 whitespace-pre-wrap">
                                    {{ deviation.referenceNote }}
                                </div>
                            </div>
                            <div *ngIf="deviation.impact" class="md:col-span-2">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Impact</label>
                                <div class="bg-gray-50 p-3 rounded border border-gray-200 whitespace-pre-wrap">
                                    {{ deviation.impact }}
                                </div>
                            </div>
                            <div *ngIf="deviation.resolution" class="md:col-span-2">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Resolution</label>
                                <div class="bg-gray-50 p-3 rounded border border-gray-200 whitespace-pre-wrap">
                                    {{ deviation.resolution }}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `,
})
export class ProductDeviationsTabComponent implements OnInit {
    private deviationsService = inject(DeviationsService);

    @Input() productId!: string;

    isLoading = signal<boolean>(false);
    deviations = signal<DeviationsResponseDto[]>([]);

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

    getStatusClass(status: string): string {
        switch (status?.toLowerCase()) {
            case 'closed':
                return 'bg-green-100 text-green-800';
            case 'open':
                return 'bg-red-100 text-red-800';
            case 'in progress':
                return 'bg-blue-100 text-blue-800';
            case 'under review':
                return 'bg-yellow-100 text-yellow-800';
            case 'cancelled':
                return 'bg-gray-100 text-gray-800';
            default:
                return 'bg-gray-100 text-gray-800';
        }
    }
}
