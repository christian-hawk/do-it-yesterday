import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HcLotReleaseConfigResponseDto } from '@qc/shared';

@Component({
    selector: 'qc-hc-lot-release-config',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div *ngIf="config" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc mb-6">
            <div class="p-6 border-b border-gray-200">
                <h3 class="text-xl font-semibold text-gray-800">Health Canada Lot Release Configurations</h3>
            </div>
            <div class="p-6">
                <div class="border-l-4 border-blue-500 pl-4 mb-4">
                    <div class="grid grid-cols-1 md:grid-cols-4 gap-6">
                        <div>
                            <label class="block text-xs uppercase tracking-wide text-gray-500">Group</label>
                            <div class="text-sm font-medium text-gray-900">{{ config.group || 'Not specified' }}</div>
                        </div>
                        <div>
                            <label class="block text-xs uppercase tracking-wide text-gray-500">Product</label>
                            <div class="text-sm font-medium text-gray-900">{{ getProductName(config.productId || '') }}</div>
                        </div>
                        <div>
                            <label class="block text-xs uppercase tracking-wide text-gray-500">Submitted By</label>
                            <div class="text-sm font-medium text-gray-900">{{ config.submittedBy || 'Not specified' }}</div>
                        </div>
                        <div>
                            <label class="block text-xs uppercase tracking-wide text-gray-500">Submission Email</label>
                            <div class="text-sm font-medium text-gray-900">{{ config.submissionEmailTo || 'Not specified' }}</div>
                        </div>
                    </div>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mt-4">
                        <div>
                            <label class="block text-xs uppercase tracking-wide text-gray-500">Electronic Submission Required</label>
                            <div class="text-sm font-medium text-gray-900">{{ config.electronicSubmissionRequired ? 'Yes' : 'No' }}</div>
                        </div>
                        <div>
                            <label class="block text-xs uppercase tracking-wide text-gray-500">Submission Deadline (Days)</label>
                            <div class="text-sm font-medium text-gray-900">{{ config.submissionDeadlineDays || 'Not specified' }}</div>
                        </div>
                        <div>
                            <label class="block text-xs uppercase tracking-wide text-gray-500">DIN Number</label>
                            <div class="text-sm font-medium text-gray-900">{{ config.dinNumber || 'Not specified' }}</div>
                        </div>
                        <div>
                            <label class="block text-xs uppercase tracking-wide text-gray-500">DPD Number</label>
                            <div class="text-sm font-medium text-gray-900">{{ config.dpdNumber || 'Not specified' }}</div>
                        </div>
                    </div>

                    <div *ngIf="config.notes" class="mt-4">
                        <label class="block text-xs uppercase tracking-wide text-gray-500">Notes</label>
                        <div class="text-sm font-medium text-gray-900 bg-gray-50 p-3 rounded border whitespace-pre-wrap">{{ config.notes }}</div>
                    </div>
                </div>
            </div>
        </div>
    `,
})
export class HcLotReleaseConfigComponent {
    @Input() config!: HcLotReleaseConfigResponseDto | null;
    @Input() getProductName!: (productId: string) => string;
}
