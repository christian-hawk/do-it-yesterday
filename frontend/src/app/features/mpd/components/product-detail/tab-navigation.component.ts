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
            <nav class="-mb-px flex space-x-8">
                    <button
                        *ngFor="let tab of tabs"
                        (click)="onTabSelect(tab.id)"
                        [class]="getTabClasses(tab.id)"
                        class="py-2 px-1 border-b-2 font-medium text-sm whitespace-nowrap flex-shrink-0"
                    >
                        {{ tab.label }}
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

    getTabClasses(tabId: string): string {
        const baseClasses = 'py-2 px-1 border-b-2 font-medium text-sm whitespace-nowrap';
        if (tabId === this.activeTab) {
            return `${baseClasses} border-lime-500 text-lime-600`;
        }
        return `${baseClasses} border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300`;
    }
}
