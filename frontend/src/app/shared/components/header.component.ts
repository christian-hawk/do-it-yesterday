import { Component, Input } from '@angular/core';

@Component({
    selector: 'qc-header',
    standalone: true,
    imports: [],
    template: `
        <div class="border-b-1 border-neutral-150 shadow-qc px-10 py-8 flex justify-between">
            <h1 class="text-3xl font-bold">{{ title }}</h1>
            <ng-content></ng-content>
        </div>
    `,
})
export class HeaderComponent {
    @Input() title: string = '';
}
