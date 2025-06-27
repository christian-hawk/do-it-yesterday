import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RecallProcessConfigResponseDto } from '@qc/shared';

@Component({
    selector: 'qc-recall-process-config',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div *ngIf="config" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc mb-6">
            <div class="p-6 border-b border-gray-200">
                <h3 class="text-xl font-semibold text-gray-800">Recall Process Configuration</h3>
            </div>
            <div class="p-6">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Emergency Contact 1</label>
                        <div class="text-sm text-gray-900">{{ getContactName(config.emergencyContact1Id || '') }}</div>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Emergency Contact 2</label>
                        <div class="text-sm text-gray-900">{{ getContactName(config.emergencyContact2Id || '') }}</div>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Reporting to HC Contact</label>
                        <div class="text-sm text-gray-900">{{ getContactName(config.reportingToHcContactId || '') }}</div>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Follow-up to HC Contact</label>
                        <div class="text-sm text-gray-900">{{ getContactName(config.followUpToHcContactId || '') }}</div>
                    </div>
                </div>
                
                <div *ngIf="config.notes" class="mt-6">
                    <label class="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                    <div class="text-sm text-gray-900 bg-gray-50 p-3 rounded border">{{ config.notes }}</div>
                </div>
            </div>
        </div>
    `
})
export class RecallProcessConfigComponent {
    @Input() config!: RecallProcessConfigResponseDto | null;
    @Input() getContactName!: (contactId: string) => string;
} 