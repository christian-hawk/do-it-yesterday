import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GeneralOverviewType } from '@qc/shared';

@Component({
    selector: 'qc-general-overview-section',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6 mb-8">
            <h2 class="text-xl font-bold mb-6">General Overview</h2>
            <div
                class="space-y-3"
                *ngIf="clientRecord.generalOverview && clientRecord.generalOverview.length > 0; else noOverview"
            >
                <div *ngFor="let overview of clientRecord.generalOverview">
                    <div class="flex items-center p-3 border border-gray-200 rounded-lg" *ngIf="overview.isSelected">
                        <div
                            class="w-4 h-4 rounded border border-gray-300 flex items-center justify-center"
                            [class.bg-lime-500]="overview.isSelected"
                            [class.border-lime-500]="overview.isSelected"
                        >
                            <svg
                                *ngIf="overview.isSelected"
                                class="w-3 h-3 text-white"
                                fill="currentColor"
                                viewBox="0 0 20 20"
                            >
                                <path
                                    fill-rule="evenodd"
                                    d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                    clip-rule="evenodd"
                                />
                            </svg>
                        </div>
                        <span class=" ms-2">{{ getOverviewTypeLabel(overview.overviewType) }}</span>
                    </div>
                </div>
            </div>
            <ng-template #noOverview><p class=" opacity-60">No general overview items recorded.</p></ng-template>
        </div>
    `,
})
export class GeneralOverviewSectionComponent {
    @Input() clientRecord: any;

    getOverviewTypeLabel(type: GeneralOverviewType): string {
        const labels: Record<GeneralOverviewType, string> = {
            [GeneralOverviewType.OTC_DRUG]: 'OTC Drug',
            [GeneralOverviewType.PRESCRIPTION_DRUG_LIST]: 'Prescription Drug List',
            [GeneralOverviewType.CONTROLLED_DRUG]: 'Controlled Drug',
            [GeneralOverviewType.NARCOTICS]: 'Narcotics',
            [GeneralOverviewType.NATURAL_HEALTH_PRODUCT]: 'Natural Health Product',
            [GeneralOverviewType.MEDICAL_DEVICE]: 'Medical Device',
            [GeneralOverviewType.SCHEDULE_D_BIOLOGIC_VACCINE]: 'Schedule D Biologic/Vaccine',
            [GeneralOverviewType.SPECIAL_ACCESS_PROGRAM]: 'Special Access Program',
            [GeneralOverviewType.NON_PRESCRIPTION_DRUGS_NOT_SUBJECT_TO_TESTING]:
                'Non-Prescription Drugs Not Subject to Testing',
            [GeneralOverviewType.ETHICAL_DRUG]: 'Ethical Drug',
            [GeneralOverviewType.SCHEDULE_C_RADIOPHARMACEUTICAL]: 'Schedule C Radiopharmaceutical',
            [GeneralOverviewType.DISINFECTANT_DRUG]: 'Disinfectant Drug',
            [GeneralOverviewType.PRECURSOR]: 'Precursor',
        };

        return labels[type] || type;
    }
}
