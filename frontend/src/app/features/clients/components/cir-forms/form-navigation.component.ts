import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavigationItem } from './core/form-section.interface';



@Component({
    selector: 'qc-form-navigation',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div
            class="form-nav fixed right-0 h-full w-72 bg-neutral-50 border-l border-neutral-150 z-30 pt-8 px-2"
            [style.top.px]="topOffset"
        >
            <div class="p-6">
                <nav>
                    <div
                        *ngFor="let item of items"
                        class="cursor-pointer py-2"
                        (click)="onItemClick(item.id)"
                    >
                        <div class="flex items-center justify-between">
                            <span 
                                class=""
                                [class.font-bold]="item.isActive"
                            >
                                {{ item.title }}
                            </span>
                        </div>
                    </div>
                    <div class="mt-6 p-6 border-1 border-dashed border-gray-300 rounded-lg hover:border-lime-400 hover:bg-lime-50 transition-all cursor-pointer"
                         (click)="onAddSection()"
                         *ngIf="showAddSection">
                        <div class="text-center">
                            <div class="w-8 h-8 bg-lime-100 rounded-full flex items-center justify-center mx-auto mb-2">
                                <span class="material-symbols-outlined  text-lime-600">add</span>
                            </div>
                            <span class=" font-medium text-gray-700">Add Section</span>
                        </div>
                    </div>
                </nav>
            </div>
        </div>
    `,
})
export class FormNavigationComponent {
    @Input() items: NavigationItem[] = [];
    @Input() topOffset: number = 80;
    @Input() showAddSection: boolean = true;
    @Output() itemClick = new EventEmitter<string>();
    @Output() addSection = new EventEmitter<void>();

    onItemClick(sectionId: string): void {
        this.itemClick.emit(sectionId);
    }

    onAddSection(): void {
        this.addSection.emit();
    }
}
