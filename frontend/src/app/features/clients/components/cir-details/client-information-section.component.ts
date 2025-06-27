import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
    selector: 'qc-client-information-section',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6 mb-8">
            <h2 class="text-xl font-bold mb-6">Client Information</h2>
            <div *ngIf="clientRecord; else noData">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label class="block text-sm opacity-50 mb-1">Document Number</label>
                        <div class="text-sm">{{ clientRecord.documentNumber || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block text-sm opacity-50 mb-1">As of Date</label>
                        <div class="text-sm">{{ formatDate(clientRecord.asOfDate) }}</div>
                    </div>
                    <div class="md:col-span-2">
                        <label class="block text-sm opacity-50 mb-1">Client Name</label>
                        <div class="text-sm">{{ clientRecord.clientName || 'Not specified' }}</div>
                    </div>
                    <div class="md:col-span-2">
                        <label class="block text-sm opacity-50 mb-1">Address</label>
                        <div class="text-sm">{{ clientRecord.clientAddress || 'Not specified' }}</div>
                    </div>
                    <div>
                        <label class="block text-sm opacity-50 mb-1">Website</label>
                        <div class="text-sm">
                            <a *ngIf="clientRecord.clientWebsite" 
                               [href]="'https://' + clientRecord.clientWebsite" 
                               target="_blank" 
                               class="text-lime-600 hover:text-lime-700">
                                {{ clientRecord.clientWebsite }}
                            </a>
                            <span *ngIf="!clientRecord.clientWebsite">Not specified</span>
                        </div>
                    </div>
                    <div>
                        <label class="block text-sm opacity-50 mb-1">Quality Manual Reference</label>
                        <div class="text-sm text-gray-900">{{ clientRecord.qualityManualRef || 'Not specified' }}</div>
                    </div>
                </div>
            </div>
            <ng-template #noData>
                <div class="text-gray-500 text-center py-4">
                    Loading client information...
                </div>
            </ng-template>
        </div>
    `
})
export class ClientInformationSectionComponent {
    @Input() clientRecord: any;

    formatDate(dateString: string | undefined): string {
        if (!dateString) return 'N/A';
        return new Date(dateString).toLocaleDateString('en-CA');
    }
} 