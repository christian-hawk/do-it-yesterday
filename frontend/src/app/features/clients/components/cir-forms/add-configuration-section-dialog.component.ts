import { DialogBaseComponent } from '@/app/core/components';
import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DIALOG_DATA } from '@angular/cdk/dialog';

interface ConfigurationSection {
    id: string;
    title: string;
    description: string;
    icon: string;
    hasData: boolean;
    count: number;
    allowMultiple: boolean;
}

@Component({
    selector: 'qc-add-configuration-section-dialog',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="dialog bg-white rounded-lg shadow-xl w-full">
            <div class="flex justify-between items-center p-6 border-b border-gray-200">
                <h2 class="text-xl font-bold">Add Configuration Section</h2>
                <button
                    type="button"
                    class="flex items-center opacity-30 hover:opacity-50 cursor-pointer"
                    (click)="close()"
                >
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            stroke-width="2"
                            d="M6 18L18 6M6 6l12 12"
                        />
                    </svg>
                </button>
            </div>

            <div class="p-6">
                <p class="opacity-50 mb-6">
                    Select a configuration section to add to your Client Information Record.
                </p>

                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-h-96 overflow-y-auto min-h-225">
                    <div
                        *ngFor="let section of availableSections; let i = index"
                        class="relative shadow-qc p-4 border rounded-lg transition-colors cursor-pointer hover:shadow-xl/5"
                        [class.border-gray-300]="!isSectionDisabled(section.id)"
                        [class.hover:border-lime-300]="!isSectionDisabled(section.id)"
                        [class.hover:bg-lime-50]="!isSectionDisabled(section.id)"
                        [class.border-gray-200]="isSectionDisabled(section.id)"
                        [class.bg-gray-50]="isSectionDisabled(section.id)"
                        [class.cursor-not-allowed]="isSectionDisabled(section.id)"
                        (click)="!isSectionDisabled(section.id) && selectSection(section.id)"
                    >
                        <div class="text-center">
                            <div class="flex items-center justify-center mb-3">
                                <div
                                    class="w-12 h-12 rounded-lg flex items-center justify-center"
                                    [class.bg-blue-100]="getIconColor(i) === 'blue'"
                                    [class.bg-green-100]="getIconColor(i) === 'green'"
                                    [class.bg-purple-100]="getIconColor(i) === 'purple'"
                                    [class.bg-red-100]="getIconColor(i) === 'red'"
                                    [class.bg-yellow-100]="getIconColor(i) === 'yellow'"
                                    [class.bg-indigo-100]="getIconColor(i) === 'indigo'"
                                    [class.bg-pink-100]="getIconColor(i) === 'pink'"
                                    [class.bg-orange-100]="getIconColor(i) === 'orange'"
                                    [class.opacity-50]="isSectionDisabled(section.id)"
                                >
                                    <span
                                        class="material-symbols-outlined text-xl"
                                        [class.text-blue-600]="getIconColor(i) === 'blue'"
                                        [class.text-green-600]="getIconColor(i) === 'green'"
                                        [class.text-purple-600]="getIconColor(i) === 'purple'"
                                        [class.text-red-600]="getIconColor(i) === 'red'"
                                        [class.text-yellow-600]="getIconColor(i) === 'yellow'"
                                        [class.text-indigo-600]="getIconColor(i) === 'indigo'"
                                        [class.text-pink-600]="getIconColor(i) === 'pink'"
                                        [class.text-orange-600]="getIconColor(i) === 'orange'"
                                        >{{ section.icon }}</span
                                    >
                                </div>
                            </div>
                            <div
                                class=" font-medium mb-1"
                                [class.text-gray-900]="!isSectionDisabled(section.id)"
                                [class.text-gray-500]="isSectionDisabled(section.id)"
                            >
                                {{ section.title }}
                            </div>
                            <div class="text-xs opacity-50">
                                {{ section.description }}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <style>
            .material-symbols-outlined {
                font-family: 'Material Symbols Outlined';
                font-weight: normal;
                font-style: normal;
                font-size: 24px;
                line-height: 1;
                letter-spacing: normal;
                text-transform: none;
                display: inline-block;
                white-space: nowrap;
                word-wrap: normal;
                direction: ltr;
                -webkit-font-feature-settings: 'liga';
                -webkit-font-smoothing: antialiased;
            }
        </style>
    `,
})
export class AddConfigurationSectionDialogComponent extends DialogBaseComponent {
    readonly data = inject(DIALOG_DATA);

    availableSections: ConfigurationSection[] = this.data.configurationSections || [];

    constructor() {
        super();
        console.log('AddConfigurationSectionDialogComponent initialized');
        console.log('Dialog data:', this.data);
        console.log('Available sections:', this.availableSections);
    }

    selectSection(sectionId: string): void {
        this.dialogRef.close(sectionId);
    }

    isSectionDisabled(sectionId: string): boolean {
        const section = this.availableSections.find((s) => s.id === sectionId);
        return section ? !section.allowMultiple && section.count > 0 : false;
    }

    getIconColor(index: number): string {
        const colors = ['blue', 'green', 'purple', 'red', 'yellow', 'indigo', 'pink', 'orange'];
        return colors[index % colors.length];
    }
}
