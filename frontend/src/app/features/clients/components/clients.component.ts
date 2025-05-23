import { HeaderComponent } from '@/app/shared/components';
import { Component } from '@angular/core';

@Component({
    selector: 'qc-clients',
    standalone: true,
    imports: [HeaderComponent],
    template: `
        <qc-header title="Clients" />
        <div></div>
    `,
})
export class ClientsComponent {}
