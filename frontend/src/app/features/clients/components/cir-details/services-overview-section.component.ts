import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ServicesProvidedLabels } from '@qc/shared/enums';

@Component({
    selector: 'qc-services-overview-section',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6 mb-8">
            <h2 class="text-xl font-bold mb-6">Services & Overview</h2>
            <div *ngIf="clientRecord; else noData">
                <div class="space-y-4">
                    <div>
                        <label class="block  opacity-50 mb-1">Market Authorization Holder (MAH)</label>
                        <div class="">{{ formatYesNo(clientRecord.mahHolder) }}</div>
                    </div>

                    <div>
                        <label class="block  opacity-50 mb-1">Services Provided by Q&C</label>
                        <div class="">
                            {{ getServicesProvidedLabel(clientRecord.servicesProvidedByQc) || 'Not specified' }}
                        </div>
                    </div>

                    <div class="border-t border-t-gray-200 pt-4 mt-6">
                        <h3 class="text-lg font-semibold mb-1">Product Storage Configuration</h3>
                        <div class=" opacity-60" *ngIf="getSelectedStorageTypes().length > 0; else noStorage">
                            {{ getSelectedStorageTypes().join(', ') }}
                        </div>
                        <ng-template #noStorage>
                            <div class=" opacity-60">Not specified</div>
                        </ng-template>
                    </div>

                    <div class="border-t border-t-gray-200 pt-4 mt-6">
                        <h3 class="text-lg font-semibold mb-1">Client Quality Manual</h3>

                        <div class="space-y-3">
                            <div>
                                <label class="block  opacity-50 mb-1">Reference Number (As per QR-004)</label>
                                <div class="">
                                    {{ clientRecord.clientQualityManualReferenceNumber || 'Not specified' }}
                                </div>
                            </div>

                            <div>
                                <label class="block  opacity-50 mb-1">Document Control to send to Client?</label>
                                <div class="">
                                    {{
                                        clientRecord.documentControlToClient
                                            ? getDocumentControlTypeLabel(clientRecord.documentControlToClient)
                                            : 'Not specified'
                                    }}
                                </div>
                            </div>

                            <div >
                                <label class="block  opacity-50 mb-1">Contact</label>
                                <div class="">
                                    {{
                                        getContactName
                                            ? getContactName(clientRecord.documentControlToClientContactId)
                                            : clientRecord.documentControlToClientContactId || 'Not specified'
                                    }}
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="border-t border-t-gray-200 pt-4 mt-6">
                        <h3 class="text-lg font-semibold mb-1">Client/3PL SOP Training</h3>

                        <div class="space-y-3">
                            <div>
                                <label class="block  opacity-50 mb-1">Does Q&C provide SOP training to client?</label>
                                <div class="">{{ formatYesNo(clientRecord?.sopTrainingProvided) }}</div>
                            </div>

                            <div>
                                <label class="block  opacity-50 mb-1">Delivery</label>
                                <div class="">{{ getSopTrainingDeliveryText() }}</div>
                            </div>

                            <div>
                                <label class="block  opacity-50 mb-1">Who sends/arranges the training?</label>
                                <div class="">{{ clientRecord.sopTrainingArrangedBy || 'Not specified' }}</div>
                            </div>
                        </div>
                    </div>

                    <div class="border-t border-t-gray-200 pt-4 mt-6">
                        <h3 class="text-lg font-semibold mb-1">Client/3PL GMP Training</h3>

                        <div class="space-y-3">
                            <div>
                                <label class="block  opacity-50 mb-1">Does Q&C provide GMP training to client?</label>
                                <div class="">{{ formatYesNo(clientRecord?.gmpTrainingProvided) }}</div>
                            </div>

                            <div>
                                <label class="block  opacity-50 mb-1">Delivery</label>
                                <div class="">{{ getGmpTrainingDeliveryText() }}</div>
                            </div>

                            <div>
                                <label class="block  opacity-50 mb-1">Who sends/arranges the training?</label>
                                <div class="">{{ clientRecord.gmpTrainingArrangedBy || 'Not specified' }}</div>
                            </div>
                        </div>
                    </div>

                    <div class="border-t border-t-gray-200 pt-4 mt-6">
                        <h3 class="text-lg font-semibold mb-1">Notes</h3>
                        <p class=" whitespace-pre-wrap">
                            {{ clientRecord.generalOverviewNotes || 'No notes provided.' }}
                        </p>
                    </div>
                </div>
            </div>
            <ng-template #noData>
                <div class="text-gray-500 text-center py-4">Loading services information...</div>
            </ng-template>
        </div>
    `,
})
export class ServicesOverviewSectionComponent {
    @Input() clientRecord: any;
    @Input() getContactName?: (contactId: string | undefined) => string;

    formatYesNo(value: any): string {
        if (value === true) return 'Yes';
        if (value === false) return 'No';
        return 'Not specified';
    }

    getServicesProvidedLabel(type: string): string {
        return ServicesProvidedLabels[type as keyof typeof ServicesProvidedLabels] || type;
    }

    getStorageTypeLabel(type: string): string {
        const labels: Record<string, string> = {
            DIRECT_SHIP: 'Direct Ship',
            THIRD_PARTY_WAREHOUSE: 'Third Party Warehouse',
            OWN_WAREHOUSE: 'Own Warehouse',
        };

        return labels[type] || type;
    }

    getDocumentControlTypeLabel(type: string): string {
        const labels: Record<string, string> = {
            YES: 'Yes',
            HARD_COPY: 'Hard Copy',
            ECOPY: 'eCopy',
            NO: 'No',
            NA: 'N/A',
        };

        return labels[type] || type;
    }

    getSelectedStorageTypes(): string[] {
        const configs = this.clientRecord?.productStorageConfigs;
        if (!Array.isArray(configs) || configs.length === 0) {
            return [];
        }

        return configs
            .filter((c: any) => !!c?.isSelected)
            .map((c: any) => this.getStorageTypeLabel(c.storageType))
            .filter((v: string) => !!v);
    }

    getSopTrainingDeliveryText(): string {
        const parts: string[] = [];
        if (this.clientRecord?.sopTrainingDeliveryElectronically) {
            parts.push('Electronically');
        }
        if (this.clientRecord?.sopTrainingDeliveryOnsite) {
            parts.push('Onsite');
        }

        return parts.length > 0 ? parts.join(', ') : 'Not specified';
    }

    getGmpTrainingDeliveryText(): string {
        const parts: string[] = [];
        if (this.clientRecord?.gmpTrainingDeliveryElectronically) {
            parts.push('Electronically');
        }
        if (this.clientRecord?.gmpTrainingDeliveryOnsite) {
            parts.push('Onsite');
        }

        return parts.length > 0 ? parts.join(', ') : 'Not specified';
    }

    shouldShowDocumentControlContact(): boolean {
        const documentControlValue = this.clientRecord?.documentControlToClient;
        return documentControlValue && documentControlValue !== 'NO' && documentControlValue !== 'NA';
    }
}
