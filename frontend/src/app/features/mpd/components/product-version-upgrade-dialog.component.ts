import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog';
import { ButtonModule } from 'primeng/button';

export interface ProductVersionUpgradeDialogData {
    productName: string;
    currentVersion: string;
    versionMajor: number;
    versionMinor: number;
}

export interface ProductVersionUpgradeDialogResult {
    cancelled: boolean;
    upgradeMajor?: boolean;
    targetVersion?: { major: number; minor: number };
    comment?: string;
}

@Component({
    selector: 'qc-product-version-upgrade-dialog',
    standalone: true,
    imports: [CommonModule, ButtonModule, FormsModule],
    template: `
        <div class="product-version-upgrade-dialog">
            <div class="mb-6">
                <div class="flex items-center gap-3 mb-4">
                    <span class="material-symbols-outlined text-4xl text-lime-500">published_with_changes</span>
                    <div>
                        <h2 class="text-xl font-semibold text-gray-900">Confirm Version Upgrade</h2>
                        <p class="text-sm text-gray-600 mt-1">Choose the version upgrade type for your changes</p>
                    </div>
                </div>

                <div class="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
                    <div class="flex items-start gap-2">
                        <span class="material-symbols-outlined text-blue-600 text-sm mt-0.5">info</span>
                        <div class="text-sm text-blue-900">
                            <p class="font-medium mb-1">Product: {{ data.productName }}</p>
                            <p class="text-blue-800 mt-2">
                                Current Version:
                                <span class="font-mono bg-blue-100 px-2 py-0.5 rounded">v{{ data.currentVersion }}</span>
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            <div class="mb-6">
                <div class="mb-6">
                    <label class="block text-sm font-medium text-gray-700 mb-2">Comment <span class="text-red-500">*</span></label>
                    <textarea
                        [(ngModel)]="versionComment"
                        rows="3"
                        class="w-full border rounded-lg p-3 text-sm"
                        [class.border-red-500]="showCommentError()"
                        [class.border-gray-300]="!showCommentError()"
                        placeholder="Add a comment describing what changed in this version..."
                    ></textarea>
                    <div *ngIf="showCommentError()" class="text-red-500 text-sm mt-1 flex items-center gap-1">
                        <span class="material-symbols-outlined text-sm">error</span>
                        <span>Comment is required</span>
                    </div>
                </div>

                <p class="text-sm font-medium text-gray-700 mb-3">Select upgrade type:</p>
                <div class="grid grid-cols-2 gap-4">
                    <!-- Major Upgrade -->
                    <button
                        type="button"
                        (click)="onVersionUpgradeSelected(true)"
                        class="version-choice-card group hover:border-lime-500 hover:bg-lime-50 transition-all"
                        [class.border-lime-500]="upgradeMajor() === true"
                        
                    >
                        <div class="flex flex-col items-center text-center p-6">
                            <div
                                class="w-16 h-16 rounded-full bg-lime-100 group-hover:bg-lime-200 flex items-center justify-center mb-4 transition-colors"
                            >
                                <span class="material-symbols-outlined text-3xl text-lime-700">trending_up</span>
                            </div>
                            <h3 class="text-lg font-semibold text-gray-900 mb-2">Major Update</h3>
                            <div class="text-2xl font-bold text-lime-600 mb-2">{{ nextMajorVersion() }}</div>
                            <p class="text-sm text-gray-600">For significant changes (e.g., new formulation, major spec changes)</p>
                        </div>
                    </button>

                    <!-- Minor Upgrade -->
                    <button
                        type="button"
                        (click)="onVersionUpgradeSelected(false)"
                        class="version-choice-card group hover:border-blue-500 hover:bg-blue-50 transition-all"
                        [class.border-blue-500]="upgradeMajor() === false"
                        
                    >
                        <div class="flex flex-col items-center text-center p-6">
                            <div
                                class="w-16 h-16 rounded-full bg-blue-100 group-hover:bg-blue-200 flex items-center justify-center mb-4 transition-colors"
                            >
                                <span class="material-symbols-outlined text-3xl text-blue-700">edit</span>
                            </div>
                            <h3 class="text-lg font-semibold text-gray-900 mb-2">Minor Update</h3>
                            <div class="text-2xl font-bold text-blue-600 mb-2">{{ nextMinorVersion() }}</div>
                            <p class="text-sm text-gray-600">For incremental changes (e.g., minor corrections, updates)</p>
                        </div>
                    </button>
                </div>
            </div>

            <div class="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-6">
                <div class="flex items-start gap-2">
                    <span class="material-symbols-outlined text-amber-600 text-sm mt-0.5">warning</span>
                    <div class="text-sm text-amber-900">
                        <p class="font-medium mb-1">Version Tracking</p>
                        <p class="text-amber-800">
                            All changes will be tracked in the version history. You can review version changes later in the product
                            details page.
                        </p>
                    </div>
                </div>
            </div>

            <div class="flex justify-end gap-3">
                <p-button label="Cancel" severity="secondary" variant="outlined" (onClick)="onCancel()" />
            </div>
        </div>
    `,
    styles: [
        `
            .product-version-upgrade-dialog {
                min-width: 650px;
                max-width: 800px;
            }

            .version-choice-card {
                border: 2px solid #e5e7eb;
                border-radius: 12px;
                background: white;
                cursor: pointer;
                transition: all 0.2s ease;
                padding: 1.5rem;
                text-align: left;
            }

            .version-choice-card:hover {
                transform: translateY(-2px);
                box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
                border-color: #d1d5db;
            }

            .version-choice-card:active {
                transform: translateY(0);
            }

            .version-choice-card.border-lime-500 {
                border-color: #84cc16 !important;
                background-color: #f2fce4 !important;
                box-shadow: 0 0 0 3px rgba(132, 204, 22, 0.1);
            }

            .version-choice-card.border-blue-500 {
                border-color: #3b82f6 !important;
                background-color: #eff6ff !important;
                box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
            }

            button.version-choice-card {
                width: 100%;
                text-align: left;
                font-size: inherit;
                font-family: inherit;
            }

            button.version-choice-card:focus {
                outline: none;
                box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.5);
            }
        `,
    ],
})
export class ProductVersionUpgradeDialogComponent {
    private readonly dialogRef = inject(DynamicDialogRef);
    private readonly config = inject(DynamicDialogConfig);

    data: ProductVersionUpgradeDialogData = this.config.data;

    upgradeMajor = signal<boolean | null>(null);
    nextMajorVersion = signal<string>('');
    nextMinorVersion = signal<string>('');
    showCommentError = signal<boolean>(false);

    versionComment = '';

    constructor() {
        this.calculateNextVersions();
    }

    calculateNextVersions(): void {
        const { versionMajor, versionMinor } = this.data;

        // Major upgrade
        this.nextMajorVersion.set(`v${versionMajor + 1}.0`);

        // Minor upgrade with 10-limit rule
        let nextMinor = versionMinor + 1;
        let nextMajor = versionMajor;
        this.nextMinorVersion.set(`v${nextMajor}.${nextMinor}`);
    }

    onVersionUpgradeSelected(isMajor: boolean): void {
        if (!this.versionComment?.trim()) {
            this.showCommentError.set(true);
            return;
        }
        this.showCommentError.set(false);

        this.upgradeMajor.set(isMajor);

        const targetVersion = isMajor
            ? {
                major: this.data.versionMajor + 1,
                minor: 0,
            }
            : {
                major: parseInt(this.nextMinorVersion().split('.')[0].substring(1), 10),
                minor: parseInt(this.nextMinorVersion().split('.')[1], 10),
            };

        this.dialogRef.close({
            cancelled: false,
            upgradeMajor: isMajor,
            targetVersion,
            comment: this.versionComment,
        } as ProductVersionUpgradeDialogResult);
    }

    onSaveWithoutUpgrade(): void {
        this.dialogRef.close({
            cancelled: false,
            upgradeMajor: false,
            targetVersion: undefined,
        } as ProductVersionUpgradeDialogResult);
    }

    onCancel(): void {
        this.dialogRef.close({
            cancelled: true,
        } as ProductVersionUpgradeDialogResult);
    }
}
