import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MandatoryProblemReportingConfigResponseDto } from '@qc/shared';

@Component({
    selector: 'qc-mandatory-problem-reporting-config',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div *ngIf="config" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc mb-6">
            <div class="p-6 border-b border-gray-200">
                <h3 class="text-xl font-semibold text-gray-800">Mandatory Problem Reporting Configuration</h3>
            </div>
            <div class="p-6">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label class="block text-sm mb-1">Assessment Organization</label>
                        <div class="text-gray-900">{{ config.assessmentOrganization || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block text-sm mb-1">Assessment Email</label>
                        <div class="text-gray-900">{{ config.assessmentEmail || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block text-sm mb-1">Reporting to HC Organization</label>
                        <div class="text-gray-900">{{ config.reportingToHCOrganization || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block text-sm mb-1">Reporting to HC Email</label>
                        <div class="text-gray-900">{{ config.reportingToHCEmail || 'Not specified' }}</div>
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
export class MandatoryProblemReportingConfigComponent {
    @Input() config!: MandatoryProblemReportingConfigResponseDto | null;
}
