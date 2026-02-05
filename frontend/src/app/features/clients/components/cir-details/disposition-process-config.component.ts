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
                <div class="space-y-6">
                    <div>
                        <h4 class="text-lg font-bold mb-3">QA Doc Package Provider Contacts</h4>
                        <div
                            *ngIf="getQaDocPackageProviderContacts().length > 0; else noQaDocPackageProviderContacts"
                            class="space-y-3"
                        >
                            <div
                                *ngFor="let contact of getQaDocPackageProviderContacts()"
                                class="border border-gray-200 rounded-lg p-3"
                            >
                                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Name</label>
                                        <div class="text-sm font-medium text-gray-900">{{ contact.fullName || 'N/A' }}</div>
                                    </div>
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Position Title</label>
                                        <div class="text-sm font-medium text-gray-900">
                                            {{ contact.positionTitle || 'N/A' }}
                                        </div>
                                    </div>
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Email</label>
                                        <div class="text-sm font-medium text-gray-900">{{ contact.email || 'N/A' }}</div>
                                    </div>
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Phone</label>
                                        <div class="text-sm font-medium text-gray-900">{{ contact.phone || 'N/A' }}</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <ng-template #noQaDocPackageProviderContacts>
                            <div class="text-gray-500">No contacts recorded.</div>
                        </ng-template>
                    </div>

                    <div>
                        <h4 class="text-lg font-bold mb-3">Receiving Docs Provider Contacts</h4>
                        <div
                            *ngIf="getReceivingDocsProviderContacts().length > 0; else noReceivingDocsProviderContacts"
                            class="space-y-3"
                        >
                            <div
                                *ngFor="let contact of getReceivingDocsProviderContacts()"
                                class="border border-gray-200 rounded-lg p-3"
                            >
                                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Name</label>
                                        <div class="text-sm font-medium text-gray-900">{{ contact.fullName || 'N/A' }}</div>
                                    </div>
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Position Title</label>
                                        <div class="text-sm font-medium text-gray-900">
                                            {{ contact.positionTitle || 'N/A' }}
                                        </div>
                                    </div>
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Email</label>
                                        <div class="text-sm font-medium text-gray-900">{{ contact.email || 'N/A' }}</div>
                                    </div>
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Phone</label>
                                        <div class="text-sm font-medium text-gray-900">{{ contact.phone || 'N/A' }}</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <ng-template #noReceivingDocsProviderContacts>
                            <div class="text-gray-500">No contacts recorded.</div>
                        </ng-template>
                    </div>

                    <div>
                        <h4 class="text-lg font-bold mb-3">Temperature Data Logger Contacts</h4>
                        <div
                            *ngIf="getTempDataLoggerContacts().length > 0; else noTempDataLoggerContacts"
                            class="space-y-3"
                        >
                            <div
                                *ngFor="let contact of getTempDataLoggerContacts()"
                                class="border border-gray-200 rounded-lg p-3"
                            >
                                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Name</label>
                                        <div class="text-sm font-medium text-gray-900">{{ contact.fullName || 'N/A' }}</div>
                                    </div>
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Position Title</label>
                                        <div class="text-sm font-medium text-gray-900">
                                            {{ contact.positionTitle || 'N/A' }}
                                        </div>
                                    </div>
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Email</label>
                                        <div class="text-sm font-medium text-gray-900">{{ contact.email || 'N/A' }}</div>
                                    </div>
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Phone</label>
                                        <div class="text-sm font-medium text-gray-900">{{ contact.phone || 'N/A' }}</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <ng-template #noTempDataLoggerContacts>
                            <div class="text-gray-500">No contacts recorded.</div>
                        </ng-template>
                    </div>
                </div>

                <div class="border-t border-t-gray-200 mt-8 pt-6">
                    <div class="space-y-4">
                        <div class="flex items-center gap-3">
                            <div class="text-sm font-medium">Sampling Required:</div>
                            <div class="text-sm text-gray-900">{{ config.samplingRequired ? 'Yes' : 'No' }}</div>
                        </div>

                        <div *ngIf="config.samplingNotes" class="form-field">
                            <label class="block text-sm mb-1">Sampling Notes</label>
                            <div class="text-sm text-gray-900 bg-gray-50 p-3 rounded border">{{ config.samplingNotes }}</div>
                        </div>

                        <div class="flex items-center gap-3">
                            <div class="text-sm font-medium">Packaging Inspection Performed by Q&C:</div>
                            <div class="text-sm text-gray-900">{{ config.packagingInspectionByQnc ? 'Yes' : 'No' }}</div>
                        </div>

                        <div *ngIf="config.packagingInspectionByQncComments" class="form-field">
                            <label class="block text-sm mb-1">Packaging Inspection Comments</label>
                            <div class="text-sm text-gray-900 bg-gray-50 p-3 rounded border">{{ config.packagingInspectionByQncComments }}</div>
                        </div>

                        <div class="flex items-center gap-3">
                            <div class="text-sm font-medium">Test Sample Requires Data Logger:</div>
                            <div class="text-sm text-gray-900">{{ config.testSampleRequiresDatalogger ? 'Yes' : 'No' }}</div>
                        </div>

                        <div *ngIf="config.testSampleRequiresDataloggerComments" class="form-field">
                            <label class="block text-sm mb-1">Test Sample Datalogger Comments</label>
                            <div class="text-sm text-gray-900 bg-gray-50 p-3 rounded border">{{ config.testSampleRequiresDataloggerComments }}</div>
                        </div>
                    </div>
                </div>

                <div class="border-t border-t-gray-200 pt-6">
                    <div class="space-y-6">
                        <div>
                            <h5 class="text-lg font-bold mb-3">Sample Request Emails</h5>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label class="block text-sm mb-1">To Email</label>
                                    <div class="text-sm text-gray-900">{{ config.sampleRequestEmailTo || 'Not specified' }}</div>
                                </div>
                                <div *ngIf="config.sampleRequestEmailCc">
                                    <label class="block text-sm mb-1">CC Emails</label>
                                    <div class="text-sm text-gray-900">{{ config.sampleRequestEmailCc }}</div>
                                </div>
                            </div>
                        </div>

                        <div>
                            <h5 class="text-lg font-bold mb-3">Approval Emails</h5>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label class="block text-sm mb-1">To Email</label>
                                    <div class="text-sm text-gray-900">{{ config.approvalEmailTo || 'Not specified' }}</div>
                                </div>
                                <div *ngIf="config.approvalEmailCc">
                                    <label class="block text-sm mb-1">CC Emails</label>
                                    <div class="text-sm text-gray-900">{{ config.approvalEmailCc }}</div>
                                </div>
                            </div>
                        </div>

                        <div *ngIf="config.releaseNotificationFormat">
                            <label class="block text-sm mb-1">Release Notification Subject Format</label>
                            <div class="text-sm text-gray-900 font-mono bg-gray-50 px-2 py-1 rounded">
                                {{ config.releaseNotificationFormat }}
                            </div>
                        </div>
                    </div>
                </div>

                <div class="border-t border-t-gray-200 pt-6 mt-6">
                    <h4 class="text-lg font-bold mb-3">Additional Information</h4>

                    <div *ngIf="config.assessmentNotes" class="mt-4">
                        <label class="block text-sm mb-1">Assessment Notes</label>
                        <div class=" text-gray-900 bg-gray-50 p-3 rounded border">{{ config.assessmentNotes }}</div>
                    </div>

                    <div *ngIf="config.notes" class="mt-4">
                        <label class="block text-sm mb-1">General Notes</label>
                        <div class=" text-gray-900 bg-gray-50 p-3 rounded border">{{ config.notes }}</div>
                    </div>
                </div>
            </div>
        </div>
    `,
})
export class DispositionProcessConfigComponent {
    @Input() config!: DispositionProcessConfigResponseDto | null;

    private dedupeContacts(contacts: any[]): any[] {
        if (!Array.isArray(contacts) || contacts.length === 0) {
            return [];
        }

        const map = new Map<string, any>();
        for (const c of contacts) {
            const key = [c?.fullName, c?.positionTitle, c?.email, c?.phone]
                .map((v) => (v ?? '').toString().trim().toLowerCase())
                .join('::');
            if (!map.has(key)) {
                map.set(key, c);
            }
        }

        return Array.from(map.values());
    }

    private getContactsByType(contactType: string): any[] {
        const all = this.config?.contacts;
        if (!Array.isArray(all) || all.length === 0) {
            return [];
        }

        return this.dedupeContacts(all.filter((c: any) => c?.contactType === contactType));
    }

    getQaDocPackageProviderContacts(): any[] {
        return this.getContactsByType('QA_DOC_PACKAGE_PROVIDER');
    }

    getReceivingDocsProviderContacts(): any[] {
        return this.getContactsByType('RECEIVING_DOCS_PROVIDER');
    }

    getTempDataLoggerContacts(): any[] {
        return this.getContactsByType('TEMP_DATA_LOGGER');
    }
}
