import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { catchError, of } from 'rxjs';
import { ProductService, ApprovedCarrierConfig } from '@/app/core/services/product.service';

@Component({
    selector: 'qc-product-approved-carriers-tab',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div *ngIf="isLoading()" class="flex justify-center py-8">
                <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-lime-500"></div>
            </div>

            <div *ngIf="!isLoading()">
                <div *ngIf="carriers().length > 0; else noCarriers" class="divide-y divide-gray-200">
                    <div *ngFor="let carrier of carriers()" class="p-6">
                        <div class="mb-4">
                            <h4 class="text-lg font-semibold text-gray-900">
                                {{ carrier.transportationProviderName || 'Transportation Provider Not Specified' }}
                            </h4>
                            <div class="flex gap-4 mt-2">
                                <span
                                    class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800"
                                >
                                    {{ carrier.direction || 'Direction Not Specified' }}
                                </span>
                                <span
                                    *ngIf="carrier.controlledTempShippingUsed"
                                    class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800"
                                >
                                    Controlled Temperature
                                </span>
                                <span
                                    *ngIf="carrier.heatedServiceRequired"
                                    class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-800"
                                >
                                    Heated Service Required
                                </span>
                            </div>
                        </div>

                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label class="block text-sm font-medium text-gray-700 mb-1">Warehouse</label>
                                <div class="text-gray-900">{{ carrier.warehouseName || 'Not specified' }}</div>
                            </div>
                            <div>
                                <label class="block text-sm font-medium text-gray-700 mb-1">Container/Vehicle Type</label>
                                <div class="text-gray-900">{{ carrier.containerOrVehicleType || 'Not specified' }}</div>
                            </div>
                            <div>
                                <label class="block text-sm font-medium text-gray-700 mb-1">Temperature Data Loggers</label>
                                <div class="text-gray-900">{{ carrier.tempDataLoggersUsed ? 'Yes' : 'No' }}</div>
                            </div>
                            <div *ngIf="carrier.tempDataLoggersUsed">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Logger Type</label>
                                <div class="text-gray-900">{{ carrier.loggerType || 'Not specified' }}</div>
                            </div>
                            <div *ngIf="carrier.tempDataLoggersUsed">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Logger Location</label>
                                <div class="text-gray-900">{{ carrier.loggerLocation || 'Not specified' }}</div>
                            </div>
                            <div *ngIf="carrier.heatedServiceRequired">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Heated Service Date Range</label>
                                <div class="text-gray-900">{{ carrier.heatedServiceDateRange || 'Not specified' }}</div>
                            </div>
                            <div *ngIf="carrier.protectFromFreezingRequired">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Protect From Freezing</label>
                                <div class="text-gray-900">Required</div>
                            </div>
                            <div *ngIf="carrier.notes" class="md:col-span-2">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                                <div class="bg-gray-50 p-3 rounded border border-gray-200 whitespace-pre-wrap">
                                    {{ carrier.notes }}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <ng-template #noCarriers>
                    <div class="text-center py-8 text-gray-500">No approved carriers found for this product</div>
                </ng-template>
            </div>
        </div>
    `,
})
export class ProductApprovedCarriersTabComponent implements OnInit {
    private productService = inject(ProductService);

    @Input() productId!: string;

    isLoading = signal<boolean>(false);
    carriers = signal<ApprovedCarrierConfig[]>([]);

    ngOnInit(): void {
        if (!this.productId) {
            return;
        }

        this.loadApprovedCarriers();
    }

    private loadApprovedCarriers(): void {
        this.isLoading.set(true);

        this.productService
            .getApprovedCarriers(this.productId)
            .pipe(
                catchError((error) => {
                    console.error('Error loading approved carriers:', error);
                    return of([]);
                }),
            )
            .subscribe({
                next: (rows) => {
                    const sorted = [...(rows || [])].sort((a, b) => {
                        const wA = (a.warehouseName || '').toLowerCase();
                        const wB = (b.warehouseName || '').toLowerCase();
                        if (wA !== wB) return wA.localeCompare(wB);

                        const dA = (a.direction || '').toLowerCase();
                        const dB = (b.direction || '').toLowerCase();
                        if (dA !== dB) return dA.localeCompare(dB);

                        const pA = (a.transportationProviderName || '').toLowerCase();
                        const pB = (b.transportationProviderName || '').toLowerCase();
                        return pA.localeCompare(pB);
                    });

                    this.carriers.set(sorted);
                    this.isLoading.set(false);
                },
                error: (error) => {
                    console.error('Error in approved carriers subscription:', error);
                    this.carriers.set([]);
                    this.isLoading.set(false);
                },
            });
    }
}
