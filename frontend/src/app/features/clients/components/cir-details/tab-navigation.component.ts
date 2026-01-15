import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';

interface Tab {
    id: string;
    label: string;
    shortLabel?: string;
}

@Component({
    selector: 'qc-tab-navigation',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="border-b border-gray-200">
            <nav class="-mb-px flex space-x-4 overflow-x-auto">
                <button
                    *ngFor="let tab of tabs"
                    (click)="onTabSelect(tab.id)"
                    class="cursor-pointer py-2 px-3 border-b-2 font-medium text-sm transition-colors whitespace-nowrap relative group"
                    [class.border-lime-500]="activeTab === tab.id"
                    [class.text-lime-600]="activeTab === tab.id"
                    [class.border-transparent]="activeTab !== tab.id"
                    [class.text-gray-500]="activeTab !== tab.id"
                    [class.hover:text-gray-700]="activeTab !== tab.id"
                    [class.hover:border-gray-300]="activeTab !== tab.id"
                    [title]="tab.label"
                >
                    {{ activeTab === tab.id ? tab.label : (tab.shortLabel || tab.label) }}
                    <div *ngIf="activeTab !== tab.id && tab.shortLabel"
                         class="absolute hidden group-hover:block bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2 bg-gray-900 text-white text-xs rounded shadow-lg whitespace-nowrap z-10">
                        {{ tab.label }}
                        <div class="absolute top-full left-1/2 transform -translate-x-1/2 -mt-1">
                            <div class="border-4 border-transparent border-t-gray-900"></div>
                        </div>
                    </div>
                </button>
            </nav>
        </div>
    `,
})
export class TabNavigationComponent {
    @Input() tabs: Tab[] = [];
    @Input() activeTab: string = '';
    @Output() tabChange = new EventEmitter<string>();

    onTabSelect(tabId: string): void {
        this.tabChange.emit(tabId);
    }
}
