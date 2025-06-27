import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';

interface Tab {
    id: string;
    label: string;
}

@Component({
    selector: 'qc-tab-navigation',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="border-b border-gray-200">
            <nav class="-mb-px flex space-x-8 overflow-x-auto">
                <button
                    *ngFor="let tab of tabs"
                    (click)="onTabSelect(tab.id)"
                    class="cursor-pointer py-2 px-1 border-b-2 font-medium text-sm transition-colors whitespace-nowrap"
                    [class.border-lime-500]="activeTab === tab.id"
                    [class.text-lime-600]="activeTab === tab.id"
                    [class.border-transparent]="activeTab !== tab.id"
                    [class.text-gray-500]="activeTab !== tab.id"
                    [class.hover:text-gray-700]="activeTab !== tab.id"
                    [class.hover:border-gray-300]="activeTab !== tab.id"
                >
                    {{ tab.label }}
                </button>
            </nav>
        </div>
    `
})
export class TabNavigationComponent {
    @Input() tabs: Tab[] = [];
    @Input() activeTab: string = '';
    @Output() tabChange = new EventEmitter<string>();

    onTabSelect(tabId: string): void {
        this.tabChange.emit(tabId);
    }
} 