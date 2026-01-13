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
                        <label class="block text-xs uppercase tracking-wide text-gray-500">Emergency Contact 1</label>
                        <div class="text-sm font-medium text-gray-900">{{ getContactName(config.emergencyContact1Id || '') }}</div>
                    </div>
                    <div>
                        <label class="block text-xs uppercase tracking-wide text-gray-500">Emergency Contact 2</label>
                        <div class="text-sm font-medium text-gray-900">{{ getContactName(config.emergencyContact2Id || '') }}</div>
                    </div>
                    <div>
                        <label class="block text-xs uppercase tracking-wide text-gray-500">Reporting to HC Contact</label>
                        <div class="text-sm font-medium text-gray-900">{{ getContactName(config.reportingToHcContactId || '') }}</div>
                    </div>
                    <div>
                        <label class="block text-xs uppercase tracking-wide text-gray-500">Follow-up to HC Contact</label>
                        <div class="text-sm font-medium text-gray-900">{{ getContactName(config.followUpToHcContactId || '') }}</div>
                    </div>
                </div>

                <div class="mt-6">
                    <label class="block text-xs uppercase tracking-wide text-gray-500 mb-2">Associated SOPs</label>
                    <div *ngIf="config.sops && config.sops.length > 0; else noRecallSops" class="overflow-x-auto">
                        <table class="min-w-full border border-gray-200">
                            <thead class="bg-gray-50">
                                <tr>
                                    <th class="px-4 py-2 text-left text-xs font-medium text-gray-700 uppercase tracking-wider border-b border-gray-200">SOP Number</th>
                                    <th class="px-4 py-2 text-left text-xs font-medium text-gray-700 uppercase tracking-wider border-b border-gray-200">Title</th>
                                    <th class="px-4 py-2 text-left text-xs font-medium text-gray-700 uppercase tracking-wider border-b border-gray-200">Revision</th>
                                </tr>
                            </thead>
                            <tbody class="bg-white">
                                <tr *ngFor="let sopWithRel of config.sops" class="border-b border-gray-200 hover:bg-gray-50">
                                    <td class="px-4 py-3 text-sm text-gray-900">{{ sopWithRel.sop.sopNumber || '-' }}</td>
                                    <td class="px-4 py-3 text-sm text-gray-900">{{ sopWithRel.sop.sopTitle || '-' }}</td>
                                    <td class="px-4 py-3 text-sm text-gray-900">{{ sopWithRel.sop.sopRevision || '-' }}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <ng-template #noRecallSops>
                        <div class="text-gray-500">No SOPs recorded.</div>
                    </ng-template>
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
export class RecallProcessConfigComponent {
    @Input() config!: RecallProcessConfigResponseDto | null;
    @Input() getContactName!: (contactId: string) => string;
}
