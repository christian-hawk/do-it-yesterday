import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReturnsProcessConfigResponseDto } from '@qc/shared';

@Component({
    selector: 'qc-returns-process-config',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div *ngIf="config" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc mb-6">
            <div class="p-6 border-b border-gray-200">
                <h3 class="text-xl font-semibold text-gray-800">Returns Process Configuration</h3>
            </div>
            <div class="p-6">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label class="block text-xs uppercase tracking-wide text-gray-500">Does Client have a NO RETURN Policy?</label>
                        <div class="text-sm font-medium text-gray-900">{{ config.hasNoReturnPolicy ? 'Yes' : 'No' }}</div>
                    </div>
                    <div>
                        <label class="block text-xs uppercase tracking-wide text-gray-500">Is the 3PL/Warehouse's Returns Form Used?</label>
                        <div class="text-sm font-medium text-gray-900">{{ config.usesWarehouseReturnsForm ? 'Yes' : 'No' }}</div>
                    </div>
                </div>

                <div *ngIf="config.noReturnPolicyComments" class="mt-6">
                    <label class="block text-xs uppercase tracking-wide text-gray-500">NO RETURN Policy Comments</label>
                    <div class="text-sm font-medium text-gray-900 bg-gray-50 p-3 rounded border whitespace-pre-wrap">{{ config.noReturnPolicyComments }}</div>
                </div>

                <div *ngIf="config.warehouseReturnsFormComments" class="mt-6">
                    <label class="block text-xs uppercase tracking-wide text-gray-500">Warehouse Returns Form Comments</label>
                    <div class="text-sm font-medium text-gray-900 bg-gray-50 p-3 rounded border whitespace-pre-wrap">
                        {{ config.warehouseReturnsFormComments }}
                    </div>
                </div>

                <div class="mt-6">
                    <label class="block text-xs uppercase tracking-wide text-gray-500">Notes</label>
                    <div class="text-sm font-medium text-gray-900 bg-gray-50 p-3 rounded border whitespace-pre-wrap">
                        {{ config.notes || 'Not specified' }}
                    </div>
                </div>
            </div>
        </div>
    `,
})
export class ReturnsProcessConfigComponent {
    @Input() config!: ReturnsProcessConfigResponseDto | null;
}
