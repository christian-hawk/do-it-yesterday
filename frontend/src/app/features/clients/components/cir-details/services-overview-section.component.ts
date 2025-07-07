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
                        <label class="block  opacity-50 mb-1">Services Provided by Q&C</label>
                        <div class="">
                            {{ getServicesProvidedLabel(clientRecord.servicesProvidedByQc) || 'Not specified' }}
                        </div>
                    </div>
                    <div>
                        <label class="block  opacity-50 mb-1">General Overview Notes</label>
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

    getServicesProvidedLabel(type: string): string {
        return ServicesProvidedLabels[type as keyof typeof ServicesProvidedLabels] || type;
    }
}
