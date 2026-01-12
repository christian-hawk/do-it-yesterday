import { Component, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ComplaintsProcessConfigResponseDto, OrganizationResponseDto } from '@qc/shared';
import { OrganizationService } from '@/app/core/services/organization.service';

@Component({
    selector: 'qc-complaints-process-config',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div *ngIf="config" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc mb-6">
            <div class="p-6 border-b border-gray-200">
                <h3 class="text-xl font-semibold text-gray-800">Complaints Process Configuration</h3>
            </div>
            <div class="p-6">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label class="block text-xs uppercase tracking-wide text-gray-500">Intake Report Organization</label>
                        <div class="text-sm font-medium text-gray-900">
                            {{ (intakeReportOrganization$ | async)?.organizationName || 'Not specified' }}
                        </div>
                    </div>
                    <div>
                        <label class="block text-xs uppercase tracking-wide text-gray-500">Intake Report Email</label>
                        <div class="text-sm font-medium text-gray-900">{{ config.intakeReportEmail || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block text-xs uppercase tracking-wide text-gray-500">Intake Report Phone</label>
                        <div class="text-sm font-medium text-gray-900">{{ config.intakeReportPhone || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block text-xs uppercase tracking-wide text-gray-500">First Provided To Email</label>
                        <div class="text-sm font-medium text-gray-900">{{ config.firstProvidedToEmail || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block text-xs uppercase tracking-wide text-gray-500">Q&C Receives From Email</label>
                        <div class="text-sm font-medium text-gray-900">{{ config.qncReceivesFromEmail || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block text-xs uppercase tracking-wide text-gray-500">Q&C Sends To Email</label>
                        <div class="text-sm font-medium text-gray-900">{{ config.qncSendsToEmail || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block text-xs uppercase tracking-wide text-gray-500">Reconciliation Check Required</label>
                        <div class="text-sm font-medium text-gray-900">{{ config.reconciliationRequired ? 'Yes' : 'No' }}</div>
                    </div>
                    <div *ngIf="config.reconciliationRequired">
                        <label class="block text-xs uppercase tracking-wide text-gray-500">Reconciliation Frequency</label>
                        <div class="text-sm font-medium text-gray-900">
                            {{ getReconciliationFrequencyLabel(config.reconciliationFrequency) || 'Not specified' }}
                        </div>
                    </div>
                    <div>
                        <label class="block text-xs uppercase tracking-wide text-gray-500">Investigation Report From</label>
                        <div class="text-sm font-medium text-gray-900">{{ config.investigationReportFrom || 'Not specified' }}</div>
                    </div>
                </div>

                <div *ngIf="config.notes" class="mt-6">
                    <label class="block text-xs uppercase tracking-wide text-gray-500">Notes</label>
                    <div class="text-sm font-medium text-gray-900 bg-gray-50 p-3 rounded border whitespace-pre-wrap">{{ config.notes }}</div>
                </div>

                <div *ngIf="config.sops && config.sops.length > 0" class="mt-6">
                    <label class="block text-xs uppercase tracking-wide text-gray-500">SOPs</label>
                    <div class="space-y-2">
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
                </div>
            </div>
        </div>
    `,
})
export class ComplaintsProcessConfigComponent {
    private organizationService = inject(OrganizationService);

    intakeReportOrganization$: Observable<OrganizationResponseDto | null> = of(null);

    private _config: ComplaintsProcessConfigResponseDto | null = null;
    @Input() set config(value: ComplaintsProcessConfigResponseDto | null) {
        this._config = value;
        const organizationId = value?.intakeReportOrganizationId;
        this.intakeReportOrganization$ = organizationId
            ? this.organizationService.getOrganization(organizationId).pipe(
                catchError(() => of(null)),
            )
            : of(null);
    }
    get config(): ComplaintsProcessConfigResponseDto | null {
        return this._config;
    }

    getReconciliationFrequencyLabel(value?: string | null): string {
        switch ((value || '').toUpperCase()) {
            case 'WEEKLY':
                return 'Weekly';
            case 'MONTHLY':
                return 'Monthly';
            case 'QUARTERLY':
                return 'Quarterly';
            case 'ANNUALLY':
                return 'Annually';
            default:
                return value || '';
        }
    }
}
