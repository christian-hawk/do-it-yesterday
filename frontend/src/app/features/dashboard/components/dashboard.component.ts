import { HeaderComponent } from '@/app/shared/components';
import { Component } from '@angular/core';

@Component({
    selector: 'qc-dashboard',
    standalone: true,
    imports: [HeaderComponent],
    template: `
        <qc-header title="Dashboard" />
        <div></div>
    `,
})
export class DashboardComponent {}
