import { HeaderComponent } from '@/app/shared/components';
import { Component } from '@angular/core';

@Component({
    selector: 'qc-compliance',
    standalone: true,
    imports: [HeaderComponent],
    template: `
        <qc-header title="Compliance" />
        <div></div>
    `,
})
export class ComplianceComponent {}
