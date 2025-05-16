import { Component, Input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
    selector: 'app-auth-wrapper',
    standalone: true,
    imports: [CommonModule, RouterModule],
    styles: [
        `
            :host {
                display: contents;
            }
        `,
    ],
    template: `
        <div class="grid grid-cols-2 gap-4 min-h-screen p-6">
            <div>
                <ng-content></ng-content>
            </div>
            <div>
                <div
                    class="w-full h-full bg-lime-500 rounded-xl bg-no-repeat bg-cover bg-center"
                    [ngStyle]="{ 'background-image': backgroundImage }"
                ></div>
            </div>
        </div>
    `,
})
export class AuthWrapperComponent implements OnInit {
    @Input() viewName = 'login';
    public backgroundImage: string = '';

    ngOnInit() {
        this.backgroundImage = `url(auth-${this.viewName}.jpg)`;
    }
}
