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
                    <div>
                        <label class="block text-xs uppercase tracking-wide text-gray-500">Investigation Report Due Days</label>
                        <div class="text-sm font-medium text-gray-900">{{ config.investigationReportDueDays ?? 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block text-xs uppercase tracking-wide text-gray-500">Zen Project Due Days</label>
                        <div class="text-sm font-medium text-gray-900">{{ config.zenProjectDueDays ?? 'Not specified' }}</div>
                    </div>
                </div>

                <div *ngIf="config.notes" class="mt-6">
                    <label class="block text-xs uppercase tracking-wide text-gray-500">Notes</label>
                    <div class="text-sm font-medium text-gray-900 bg-gray-50 p-3 rounded border whitespace-pre-wrap">{{ config.notes }}</div>
                </div>

                <div *ngIf="config.sops && config.sops.length > 0" class="mt-6">
                    <label class="block text-xs uppercase tracking-wide text-gray-500 mb-2">SOPs</label>
                    <div class="overflow-x-auto">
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
