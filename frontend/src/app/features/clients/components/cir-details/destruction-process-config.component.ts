import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DestructionProcessConfigResponseDto } from '@qc/shared';

@Component({
    selector: 'qc-destruction-process-config',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div *ngIf="config" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc mb-6">
            <div class="p-6 border-b border-gray-200">
                <h3 class="text-xl font-semibold text-gray-800">Destruction Process Configuration</h3>
            </div>
            <div class="p-6">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label class="block text-xs uppercase tracking-wide text-gray-500">Approved by Q&C Only</label>
                        <div class="text-sm font-medium text-gray-900">{{ config.approvedByQncOnly ? 'Yes' : 'No' }}</div>
                    </div>
                    <div>
                        <label class="block text-xs uppercase tracking-wide text-gray-500">Approved by Q&C Only - Comments</label>
                        <div class="text-sm font-medium text-gray-900">{{ config.approvedByQncOnlyComments || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block text-xs uppercase tracking-wide text-gray-500">Approved by Q&C and Client</label>
                        <div class="text-sm font-medium text-gray-900">{{ config.approvedByQncAndClient ? 'Yes' : 'No' }}</div>
                    </div>
                    <div>
                        <label class="block text-xs uppercase tracking-wide text-gray-500">Approved by Q&C and Client - Comments</label>
                        <div class="text-sm font-medium text-gray-900">{{ config.approvedByQncAndClientComments || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block text-xs uppercase tracking-wide text-gray-500">Certificate of Destruction Required</label>
                        <div class="text-sm font-medium text-gray-900">{{ config.certificateOfDestructionReq ? 'Yes' : 'No' }}</div>
                    </div>
                    <div>
                        <label class="block text-xs uppercase tracking-wide text-gray-500">Warehouse Damage Report Reference</label>
                        <div class="text-sm font-medium text-gray-900">{{ config.warehouseDamageReportRef || 'Not specified' }}</div>
                    </div>
                </div>

                <div *ngIf="config.productOnHoldReportDetails" class="mt-6">
                    <label class="block text-xs uppercase tracking-wide text-gray-500">Product on Hold Report Details</label>
                    <div class="text-sm font-medium text-gray-900 bg-gray-50 p-3 rounded border whitespace-pre-wrap">
                        {{ config.productOnHoldReportDetails }}
                    </div>
                </div>

                <div *ngIf="config.shortDatedReportDetails" class="mt-4">
                    <label class="block text-xs uppercase tracking-wide text-gray-500">Short-Dated Report Details</label>
                    <div class="text-sm font-medium text-gray-900 bg-gray-50 p-3 rounded border whitespace-pre-wrap">{{ config.shortDatedReportDetails }}</div>
                </div>

                <div *ngIf="config.notes" class="mt-4">
                    <label class="block text-xs uppercase tracking-wide text-gray-500">Notes</label>
                    <div class="text-sm font-medium text-gray-900 bg-gray-50 p-3 rounded border whitespace-pre-wrap">{{ config.notes }}</div>
                </div>
            </div>
        </div>
    `,
})
export class DestructionProcessConfigComponent {
    @Input() config!: DestructionProcessConfigResponseDto | null;
}
