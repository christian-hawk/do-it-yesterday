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
                        <label class="block text-sm mb-1">AE Assessment Organization</label>
                        <div class="text-gray-900">
                            {{ getOrganizationName(config.aeAssessmentOrganizationId || '') }}
                        </div>
                    </div>
                    <div>
                        <label class="block text-sm mb-1">AE Reporting Email</label>
                        <div class="text-gray-900">{{ config.aeReportingEmail || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block text-sm mb-1">PMS Organization</label>
                        <div class="text-gray-900">{{ getOrganizationName(config.pmsOrganizationId || '') }}</div>
                    </div>
                    <div>
                        <label class="block text-sm mb-1">PMS Email</label>
                        <div class="text-gray-900">{{ config.pmsEmail || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block text-sm mb-1">Literature Search Organization</label>
                        <div class="text-gray-900">
                            {{ getOrganizationName(config.literatureSearchOrganizationId || '') }}
                        </div>
                    </div>
                </div>

                <div *ngIf="config.notes" class="mt-6">
                    <label class="block text-sm mb-1">Notes</label>
                    <div class="text-gray-900 bg-gray-50 p-3 rounded border">{{ config.notes }}</div>
                </div>
            </div>
        </div>
    `,
})
export class PvProcessConfigComponent {
    @Input() config!: PvProcessConfigResponseDto | null;
    @Input() getOrganizationName!: (organizationId: string) => string;
}
