import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

interface Statistics {
    organizations: number;
    testingRequirements: number;
    packagingComponents: number;
    batchRecords: number;
    deviations: number;
    specifications: number;
    changeControlForms: number;
}

@Component({
    selector: 'qc-product-statistics-sidebar',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6 mb-6">
            <h3 class="text-xl font-semibold text-gray-800 mb-4">Product Statistics</h3>

            <div *ngIf="isLoading" class="flex justify-center py-4">
                <div class="animate-spin rounded-full h-6 w-6 border-b-2 border-lime-500"></div>
            </div>

            <div *ngIf="!isLoading" class="space-y-3">
                <div class="flex justify-between items-center py-2 border-b border-gray-100">
                    <span class="text-gray-600">Organizations</span>
                    <span class="font-semibold text-gray-900">{{ statistics.organizations }}</span>
                </div>

                <div class="flex justify-between items-center py-2 border-b border-gray-100">
                    <span class="text-gray-600">Testing Requirements</span>
                    <span class="font-semibold text-gray-900">{{ statistics.testingRequirements }}</span>
                </div>

                <div class="flex justify-between items-center py-2 border-b border-gray-100">
                    <span class="text-gray-600">Master Labels and Inserts</span>
                    <span class="font-semibold text-gray-900">{{ statistics.packagingComponents }}</span>
                </div>

                <div class="flex justify-between items-center py-2 border-b border-gray-100">
                    <span class="text-gray-600">Batch Records</span>
                    <span class="font-semibold text-gray-900">{{ statistics.batchRecords }}</span>
                </div>

                <div class="flex justify-between items-center py-2 border-b border-gray-100">
                    <span class="text-gray-600">Deviations</span>
                    <span class="font-semibold text-gray-900">{{ statistics.deviations }}</span>
                </div>

                <div class="flex justify-between items-center py-2 border-b border-gray-100">
                    <span class="text-gray-600">Specifications</span>
                    <span class="font-semibold text-gray-900">{{ statistics.specifications }}</span>
                </div>

                <div class="flex justify-between items-center py-2">
                    <span class="text-gray-600">Change Control Forms</span>
                    <span class="font-semibold text-gray-900">{{ statistics.changeControlForms }}</span>
                </div>
            </div>
        </div>
    `,
})
export class ProductStatisticsSidebarComponent {
    @Input() statistics: Statistics = {
        organizations: 0,
        testingRequirements: 0,
        packagingComponents: 0,
        batchRecords: 0,
        deviations: 0,
        specifications: 0,
        changeControlForms: 0,
    };

    @Input() isLoading: boolean = false;
}
