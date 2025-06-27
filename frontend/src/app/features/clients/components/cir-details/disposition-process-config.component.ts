import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DispositionProcessConfigResponseDto } from '@qc/shared';

@Component({
    selector: 'qc-disposition-process-config',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div *ngIf="config" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc mb-6">
            <div class="p-6 border-b border-gray-200">
                <h3 class="text-xl font-semibold text-gray-800">Disposition Process Configuration</h3>
            </div>
            <div class="p-6">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Sampling Required</label>
                        <div class="text-sm text-gray-900">{{ config.samplingRequired ? 'Yes' : 'No' }}</div>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Packaging Inspection by Q&C</label>
                        <div class="text-sm text-gray-900">{{ config.packagingInspectionByQnc ? 'Yes' : 'No' }}</div>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Test Sample Requires Datalogger</label>
                        <div class="text-sm text-gray-900">{{ config.testSampleRequiresDatalogger ? 'Yes' : 'No' }}</div>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Sample Request Email To</label>
                        <div class="text-sm text-gray-900">{{ config.sampleRequestEmailTo || 'Not specified' }}</div>
                    </div>
                    <div *ngIf="config.sampleRequestEmailCc">
                        <label class="block text-sm font-medium text-gray-700 mb-1">Sample Request Email CC</label>
                        <div class="text-sm text-gray-900">{{ config.sampleRequestEmailCc }}</div>
                    </div>
                    <div *ngIf="config.releaseNotificationFormat">
                        <label class="block text-sm font-medium text-gray-700 mb-1">Release Notification Format</label>
                        <div class="text-sm text-gray-900 font-mono bg-gray-50 px-2 py-1 rounded">{{ config.releaseNotificationFormat }}</div>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Approval Email To</label>
                        <div class="text-sm text-gray-900">{{ config.approvalEmailTo || 'Not specified' }}</div>
                    </div>
                    <div *ngIf="config.approvalEmailCc">
                        <label class="block text-sm font-medium text-gray-700 mb-1">Approval Email CC</label>
                        <div class="text-sm text-gray-900">{{ config.approvalEmailCc }}</div>
                    </div>
                </div>
                
                <div *ngIf="config.samplingNotes" class="mt-6">
                    <label class="block text-sm font-medium text-gray-700 mb-2">Sampling Notes</label>
                    <div class="text-sm text-gray-900 bg-gray-50 p-3 rounded border">{{ config.samplingNotes }}</div>
                </div>
                
                <div *ngIf="config.assessmentNotes" class="mt-4">
                    <label class="block text-sm font-medium text-gray-700 mb-2">Assessment Notes</label>
                    <div class="text-sm text-gray-900 bg-gray-50 p-3 rounded border">{{ config.assessmentNotes }}</div>
                </div>
                
                <div *ngIf="config.notes" class="mt-4">
                    <label class="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                    <div class="text-sm text-gray-900 bg-gray-50 p-3 rounded border">{{ config.notes }}</div>
                </div>
            </div>
        </div>
    `
})
export class DispositionProcessConfigComponent {
    @Input() config!: DispositionProcessConfigResponseDto | null;
} 