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
                        <label class="block text-sm mb-1">Does Client have a NO RETURN Policy?</label>
                        <div class="text-gray-900">{{ config.hasNoReturnPolicy ? 'Yes' : 'No' }}</div>
                    </div>
                    <div>
                        <label class="block text-sm mb-1">Is the 3PL/Warehouse's Returns Form Used?</label>
                        <div class="text-gray-900">{{ config.usesWarehouseReturnsForm ? 'Yes' : 'No' }}</div>
                    </div>
                </div>

                <div *ngIf="config.noReturnPolicyComments" class="mt-6">
                    <label class="block text-sm mb-1">NO RETURN Policy Comments</label>
                    <div class="text-gray-900 bg-gray-50 p-3 rounded border">{{ config.noReturnPolicyComments }}</div>
                </div>

                <div *ngIf="config.warehouseReturnsFormComments" class="mt-6">
                    <label class="block text-sm mb-1">Warehouse Returns Form Comments</label>
                    <div class="text-gray-900 bg-gray-50 p-3 rounded border">
                        {{ config.warehouseReturnsFormComments }}
                    </div>
                </div>

                <div *ngIf="config.notes" class="mt-6">
                    <label class="block text-sm mb-1">Notes</label>
                    <div class="text-gray-900 bg-gray-50 p-3 rounded border whitespace-pre-wrap">
                        {{ config.notes }}
                    </div>
                </div>
            </div>
        </div>
    `,
})
export class ReturnsProcessConfigComponent {
    @Input() config!: ReturnsProcessConfigResponseDto | null;
}
