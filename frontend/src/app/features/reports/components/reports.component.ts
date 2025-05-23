import { HeaderComponent } from '@/app/shared/components';
import { Component } from '@angular/core';

@Component({
    selector: 'qc-reports',
    standalone: true,
    imports: [HeaderComponent],
    template: `
        <qc-header title="Reports" />
        <div></div>
    `,
})
export class ReportsComponent {}
