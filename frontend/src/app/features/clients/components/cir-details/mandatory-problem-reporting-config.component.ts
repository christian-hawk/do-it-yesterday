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
                        <label class="block text-sm font-medium text-gray-700 mb-1">Incident Investigation Required</label>
                        <div class="text-sm text-gray-900">{{ config.incidentInvestigationRequired ? 'Yes' : 'No' }}</div>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Reporting Timeline (Days)</label>
                        <div class="text-sm text-gray-900">{{ config.reportingTimelineDays || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">CAPA Required</label>
                        <div class="text-sm text-gray-900">{{ config.capaRequired ? 'Yes' : 'No' }}</div>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Regulatory Notification Required</label>
                        <div class="text-sm text-gray-900">{{ config.regulatoryNotificationRequired ? 'Yes' : 'No' }}</div>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Customer Notification Required</label>
                        <div class="text-sm text-gray-900">{{ config.customerNotificationRequired ? 'Yes' : 'No' }}</div>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Reporting Form Reference</label>
                        <div class="text-sm text-gray-900">{{ config.reportingFormReference || 'Not specified' }}</div>
                    </div>
                </div>
                
                <div *ngIf="config.applicableStandards" class="mt-6">
                    <label class="block text-sm font-medium text-gray-700 mb-2">Applicable Standards</label>
                    <div class="text-sm text-gray-900 bg-gray-50 p-3 rounded border">{{ config.applicableStandards }}</div>
                </div>
                
                <div *ngIf="config.notes" class="mt-4">
                    <label class="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                    <div class="text-sm text-gray-900 bg-gray-50 p-3 rounded border">{{ config.notes }}</div>
                </div>
            </div>
        </div>
    `
})
export class MandatoryProblemReportingConfigComponent {
    @Input() config!: MandatoryProblemReportingConfigResponseDto | null;
} 