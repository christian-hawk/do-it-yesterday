import { HeaderComponent } from '@/app/shared/components';
import { Component } from '@angular/core';

@Component({
    selector: 'qc-projects',
    standalone: true,
    imports: [HeaderComponent],
    template: `
        <qc-header title="Projects" />
        <div></div>
    `,
})
export class ProjectsComponent {}
