import { Component, Input, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RecallProcessConfigResponseDto } from '@qc/shared';
import { ContactService, ContactResponseDto } from '../../../../core/services/contact.service';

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
                <div class="space-y-6">
                    <div>
                        <h4 class="text-lg font-bold mb-3">Emergency Contact 1</h4>
                        <div *ngIf="config.emergencyContact1Id; else noEmergencyContact1">
                            <div class="border border-gray-200 rounded-lg p-3">
                                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Name</label>
                                        <div class="text-sm font-medium text-gray-900">{{ getContactInfo(config.emergencyContact1Id)?.fullName || 'Loading...' }}</div>
                                    </div>
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Position Title</label>
                                        <div class="text-sm font-medium text-gray-900">{{ getContactInfo(config.emergencyContact1Id)?.positionTitle || 'N/A' }}</div>
                                    </div>
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Email</label>
                                        <div class="text-sm font-medium text-gray-900">{{ getContactInfo(config.emergencyContact1Id)?.email || 'N/A' }}</div>
                                    </div>
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Phone</label>
                                        <div class="text-sm font-medium text-gray-900">{{ getContactInfo(config.emergencyContact1Id)?.phone || 'N/A' }}</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <ng-template #noEmergencyContact1>
                            <div class="text-gray-500">No contact specified.</div>
                        </ng-template>
                    </div>

                    <div>
                        <h4 class="text-lg font-bold mb-3">Emergency Contact 2</h4>
                        <div *ngIf="config.emergencyContact2Id; else noEmergencyContact2">
                            <div class="border border-gray-200 rounded-lg p-3">
                                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Name</label>
                                        <div class="text-sm font-medium text-gray-900">{{ getContactInfo(config.emergencyContact2Id)?.fullName || 'Loading...' }}</div>
                                    </div>
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Position Title</label>
                                        <div class="text-sm font-medium text-gray-900">{{ getContactInfo(config.emergencyContact2Id)?.positionTitle || 'N/A' }}</div>
                                    </div>
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Email</label>
                                        <div class="text-sm font-medium text-gray-900">{{ getContactInfo(config.emergencyContact2Id)?.email || 'N/A' }}</div>
                                    </div>
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Phone</label>
                                        <div class="text-sm font-medium text-gray-900">{{ getContactInfo(config.emergencyContact2Id)?.phone || 'N/A' }}</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <ng-template #noEmergencyContact2>
                            <div class="text-gray-500">No contact specified.</div>
                        </ng-template>
                    </div>

                    <div>
                        <h4 class="text-lg font-bold mb-3">Reporting to HC Contact</h4>
                        <div *ngIf="config.reportingToHcContactId; else noReportingContact">
                            <div class="border border-gray-200 rounded-lg p-3">
                                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Name</label>
                                        <div class="text-sm font-medium text-gray-900">{{ getContactInfo(config.reportingToHcContactId)?.fullName || 'Loading...' }}</div>
                                    </div>
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Position Title</label>
                                        <div class="text-sm font-medium text-gray-900">{{ getContactInfo(config.reportingToHcContactId)?.positionTitle || 'N/A' }}</div>
                                    </div>
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Email</label>
                                        <div class="text-sm font-medium text-gray-900">{{ getContactInfo(config.reportingToHcContactId)?.email || 'N/A' }}</div>
                                    </div>
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Phone</label>
                                        <div class="text-sm font-medium text-gray-900">{{ getContactInfo(config.reportingToHcContactId)?.phone || 'N/A' }}</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <ng-template #noReportingContact>
                            <div class="text-gray-500">No contact specified.</div>
                        </ng-template>
                    </div>

                    <div>
                        <h4 class="text-lg font-bold mb-3">Follow-up to HC Contact</h4>
                        <div *ngIf="config.followUpToHcContactId; else noFollowUpContact">
                            <div class="border border-gray-200 rounded-lg p-3">
                                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Name</label>
                                        <div class="text-sm font-medium text-gray-900">{{ getContactInfo(config.followUpToHcContactId)?.fullName || 'Loading...' }}</div>
                                    </div>
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Position Title</label>
                                        <div class="text-sm font-medium text-gray-900">{{ getContactInfo(config.followUpToHcContactId)?.positionTitle || 'N/A' }}</div>
                                    </div>
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Email</label>
                                        <div class="text-sm font-medium text-gray-900">{{ getContactInfo(config.followUpToHcContactId)?.email || 'N/A' }}</div>
                                    </div>
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Phone</label>
                                        <div class="text-sm font-medium text-gray-900">{{ getContactInfo(config.followUpToHcContactId)?.phone || 'N/A' }}</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <ng-template #noFollowUpContact>
                            <div class="text-gray-500">No contact specified.</div>
                        </ng-template>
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

    private contactService = inject(ContactService);
    private contactCache = signal<Map<string, ContactResponseDto>>(new Map());
    private contactRequests = new Map<string, Promise<ContactResponseDto>>();

    getContactInfo(contactId: string | undefined): ContactResponseDto | null {
        if (!contactId) return null;

        const cache = this.contactCache();
        if (cache.has(contactId)) {
            return cache.get(contactId)!;
        }

        if (this.contactRequests.has(contactId)) {
            return null;
        }

        const requestPromise = new Promise<ContactResponseDto>((resolve) => {
            this.contactService.getContactById(contactId).subscribe({
                next: (contact) => {
                    const updatedCache = new Map(cache);
                    updatedCache.set(contactId, contact);
                    this.contactCache.set(updatedCache);
                    this.contactRequests.delete(contactId);
                    resolve(contact);
                },
                error: () => {
                    const fallback: ContactResponseDto = {
                        id: contactId,
                        fullName: 'Unknown Contact',
                        email: '',
                        phone: '',
                        positionTitle: '',
                    };
                    const updatedCache = new Map(cache);
                    updatedCache.set(contactId, fallback);
                    this.contactCache.set(updatedCache);
                    this.contactRequests.delete(contactId);
                    resolve(fallback);
                },
            });
        });

        this.contactRequests.set(contactId, requestPromise);
        return null;
    }
}
