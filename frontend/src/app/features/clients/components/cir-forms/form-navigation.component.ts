import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';

export interface NavigationItem {
    id: string;
    title: string;
    isActive: boolean;
}

@Component({
    selector: 'qc-form-navigation',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div
            class="form-nav fixed right-0 h-full w-72 bg-neutral-50 border-l border-neutral-150 z-30"
            [style.top.px]="topOffset"
        >
            <div class="p-6">
                <nav>
                    <div
                        *ngFor="let item of items"
                        class="cursor-pointer py-2 px-3 rounded-lg hover:bg-gray-50 transition-all duration-200"
                        (click)="onItemClick(item.id)"
                    >
                        <span class="text-sm text-gray-900" [class.font-bold]="item.isActive">
                            {{ item.title }}
                        </span>
                    </div>
                </nav>
            </div>
        </div>
    `,
})
export class FormNavigationComponent {
    @Input() items: NavigationItem[] = [];
    @Input() topOffset: number = 80;
    @Output() itemClick = new EventEmitter<string>();

    onItemClick(sectionId: string): void {
        this.itemClick.emit(sectionId);
    }
}
