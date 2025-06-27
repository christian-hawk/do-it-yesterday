import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PvProcessConfigResponseDto } from '@qc/shared';

@Component({
    selector: 'qc-pv-process-config',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div *ngIf="config" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc mb-6">
            <div class="p-6 border-b border-gray-200">
                <h3 class="text-xl font-semibold text-gray-800">Pharmacovigilance Process Configuration</h3>
            </div>
            <div class="p-6">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">PV Notification Contact</label>
                        <div class="text-sm text-gray-900">{{ getContactName(config.pvNotificationContactId || '') }}</div>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">PSUR Contact</label>
                        <div class="text-sm text-gray-900">{{ getContactName(config.psurContactId || '') }}</div>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">RMP Contact</label>
                        <div class="text-sm text-gray-900">{{ getContactName(config.rmpContactId || '') }}</div>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Standardized AE Form Required</label>
                        <div class="text-sm text-gray-900">{{ config.standardizedAeFormRequired ? 'Yes' : 'No' }}</div>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">AE Form Reference</label>
                        <div class="text-sm text-gray-900">{{ config.aeFormReference || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">SAE Reporting Timeline</label>
                        <div class="text-sm text-gray-900">{{ config.saeReportingTimeline || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">AE Reporting Timeline</label>
                        <div class="text-sm text-gray-900">{{ config.aeReportingTimeline || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">ASDE Required</label>
                        <div class="text-sm text-gray-900">{{ config.asdeRequired ? 'Yes' : 'No' }}</div>
                    </div>
                </div>
                
                <div *ngIf="config.psmfReference" class="mt-6">
                    <label class="block text-sm font-medium text-gray-700 mb-2">PSMF Reference</label>
                    <div class="text-sm text-gray-900 bg-gray-50 p-3 rounded border">{{ config.psmfReference }}</div>
                </div>
                
                <div *ngIf="config.notes" class="mt-4">
                    <label class="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                    <div class="text-sm text-gray-900 bg-gray-50 p-3 rounded border">{{ config.notes }}</div>
                </div>
            </div>
        </div>
    `
})
export class PvProcessConfigComponent {
    @Input() config!: PvProcessConfigResponseDto | null;
    @Input() getContactName!: (contactId: string) => string;
} 