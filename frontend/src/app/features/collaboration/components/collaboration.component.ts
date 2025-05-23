import { HeaderComponent } from '@/app/shared/components';
import { Component } from '@angular/core';

@Component({
    selector: 'qc-collaboration',
    standalone: true,
    imports: [HeaderComponent],
    template: `
        <qc-header title="Collaboration" />
        <div></div>
    `,
})
export class CollaborationComponent {}
