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
                        <label class="block text-sm font-medium text-gray-700 mb-1">Approved by Q&C Only</label>
                        <div class="text-sm text-gray-900">{{ config.approvedByQncOnly ? 'Yes' : 'No' }}</div>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Approved by Q&C and Client</label>
                        <div class="text-sm text-gray-900">{{ config.approvedByQncAndClient ? 'Yes' : 'No' }}</div>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Certificate of Destruction Required</label>
                        <div class="text-sm text-gray-900">{{ config.certificateOfDestructionReq ? 'Yes' : 'No' }}</div>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Warehouse Damage Report Reference</label>
                        <div class="text-sm text-gray-900">{{ config.warehouseDamageReportRef || 'Not specified' }}</div>
                    </div>
                </div>
                
                <div *ngIf="config.productOnHoldReportDetails" class="mt-6">
                    <label class="block text-sm font-medium text-gray-700 mb-2">Product on Hold Report Details</label>
                    <div class="text-sm text-gray-900 bg-gray-50 p-3 rounded border">{{ config.productOnHoldReportDetails }}</div>
                </div>
                
                <div *ngIf="config.shortDatedReportDetails" class="mt-4">
                    <label class="block text-sm font-medium text-gray-700 mb-2">Short-Dated Report Details</label>
                    <div class="text-sm text-gray-900 bg-gray-50 p-3 rounded border">{{ config.shortDatedReportDetails }}</div>
                </div>
                
                <div *ngIf="config.notes" class="mt-4">
                    <label class="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                    <div class="text-sm text-gray-900 bg-gray-50 p-3 rounded border">{{ config.notes }}</div>
                </div>
            </div>
        </div>
    `
})
export class DestructionProcessConfigComponent {
    @Input() config!: DestructionProcessConfigResponseDto | null;
} 