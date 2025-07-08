import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
    selector: 'qc-licensable-activities-section',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6 mb-8">
            <h2 class="text-xl font-bold mb-6">Licensable Activities</h2>
            <div
                class="space-y-3"
                *ngIf="
                    clientRecord.licensableActivities && clientRecord.licensableActivities.length > 0;
                    else noActivities
                "
            >
                <div *ngFor="let activity of clientRecord.licensableActivities">
                    <div class="flex items-center p-3 border border-gray-200 rounded-lg" *ngIf="activity.isSelected">
                        <div
                            class="w-4 h-4 rounded border border-gray-300 flex items-center justify-center"
                            [class.bg-lime-500]="activity.isSelected"
                            [class.border-lime-500]="activity.isSelected"
                        >
                            <span *ngIf="activity.isSelected" class="material-symbols-outlined text-white text-sm">
                                check_small
                            </span>
                        </div>
                        <span class=" ms-2">{{ activity.activityType }}</span>
                    </div>
                </div>
            </div>
            <ng-template #noActivities><p class=" opacity-60">No licensable activities recorded.</p></ng-template>
        </div>
    `,
})
export class LicensableActivitiesSectionComponent {
    @Input() clientRecord: any;
}
