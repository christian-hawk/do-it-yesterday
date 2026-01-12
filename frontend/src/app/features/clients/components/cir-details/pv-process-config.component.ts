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
                        <label class="block text-xs uppercase tracking-wide text-gray-500">AE Assessment Organization</label>
                        <div class="text-sm font-medium text-gray-900">
                            {{ getOrganizationName(config.aeAssessmentOrganizationId || '') }}
                        </div>
                    </div>
                    <div>
                        <label class="block text-xs uppercase tracking-wide text-gray-500">AE Reporting Email</label>
                        <div class="text-sm font-medium text-gray-900">{{ config.aeReportingEmail || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block text-xs uppercase tracking-wide text-gray-500">PMS Organization</label>
                        <div class="text-sm font-medium text-gray-900">{{ getOrganizationName(config.pmsOrganizationId || '') }}</div>
                    </div>
                    <div>
                        <label class="block text-xs uppercase tracking-wide text-gray-500">PMS Email</label>
                        <div class="text-sm font-medium text-gray-900">{{ config.pmsEmail || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block text-xs uppercase tracking-wide text-gray-500">Literature Search Organization</label>
                        <div class="text-sm font-medium text-gray-900">
                            {{ getOrganizationName(config.literatureSearchOrganizationId || '') }}
                        </div>
                    </div>
                </div>

                <div *ngIf="config.notes" class="mt-6">
                    <label class="block text-xs uppercase tracking-wide text-gray-500">Notes</label>
                    <div class="text-sm font-medium text-gray-900 bg-gray-50 p-3 rounded border whitespace-pre-wrap">{{ config.notes }}</div>
                </div>

                <div class="mt-6">
                    <label class="block text-xs uppercase tracking-wide text-gray-500">Associated SOPs</label>
                    <div *ngIf="config.sops && config.sops.length > 0; else noPvSops" class="space-y-2">
                        <div
                            *ngFor="let sopWithRel of config.sops"
                            class="border border-gray-200 rounded p-3 bg-white"
                        >
                            <div class="text-gray-900 font-medium">
                                {{ sopWithRel.sop.sopNumber || 'SOP' }}
                            </div>
                            <div *ngIf="sopWithRel.sop?.sopTitle" class="text-gray-700">
                                {{ sopWithRel.sop.sopTitle }}
                            </div>
                            <div *ngIf="sopWithRel.sop?.documentUrl" class="text-sm">
                                <a
                                    class="text-blue-600 hover:text-blue-800 underline"
                                    [href]="sopWithRel.sop.documentUrl"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    Open Document
                                </a>
                            </div>
                        </div>
                    </div>
                    <ng-template #noPvSops>
                        <div class="text-gray-500">No SOPs recorded.</div>
                    </ng-template>
                </div>
            </div>
        </div>
    `,
})
export class PvProcessConfigComponent {
    @Input() config!: PvProcessConfigResponseDto | null;
    @Input() getOrganizationName!: (organizationId: string) => string;
}
