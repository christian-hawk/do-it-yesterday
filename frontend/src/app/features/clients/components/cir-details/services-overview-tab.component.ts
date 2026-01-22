import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ServicesOverviewSectionComponent } from './services-overview-section.component';
import { LicensableActivitiesSectionComponent } from './licensable-activities-section.component';
import { GeneralOverviewSectionComponent } from './general-overview-section.component';

@Component({
    selector: 'qc-services-overview-tab',
    standalone: true,
    imports: [CommonModule, ServicesOverviewSectionComponent, LicensableActivitiesSectionComponent, GeneralOverviewSectionComponent],
    template: `
        <div class="space-y-6">
            <qc-services-overview-section
                [clientRecord]="clientRecord"
                [getContactName]="getContactName"
            ></qc-services-overview-section>

            <qc-general-overview-section [clientRecord]="clientRecord"></qc-general-overview-section>

            <qc-licensable-activities-section [clientRecord]="clientRecord"></qc-licensable-activities-section>
        </div>
    `,
})
export class ServicesOverviewTabComponent {
    @Input() clientRecord: any;
    @Input() getContactName?: (contactId: string | undefined) => string;
}
