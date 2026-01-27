import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog';
import { ButtonModule } from 'primeng/button';
import { DropdownModule } from 'primeng/dropdown';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { APP_CONFIG } from '@environments/environment';
import { ProgressSpinnerModule } from 'primeng/progressspinner';

export interface CirImportDialogData {
    file: File;
}

export interface CirImportDialogResult {
    cancelled: boolean;
    isUpdate?: boolean;
    selectedClientId?: string;
    upgradeMajor?: boolean;
    targetVersion?: { major: number; minor: number };
    comment?: string;
}

interface ClientOption {
    id: string;
    documentNumber: string;
    clientName: string;
    currentVersion: string;
    versionMajor: number;
    versionMinor: number;
}

@Component({
    selector: 'qc-cir-import-type-dialog',
    standalone: true,
    imports: [CommonModule, ButtonModule, DropdownModule, FormsModule, ProgressSpinnerModule],
    template: `
        <div class="cir-import-type-dialog">
            <!-- Step 1: Choose Import Type -->
            <div *ngIf="currentStep === 'import-type'">
                <div class="mb-6">
                    <div class="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
                        <div class="flex items-start gap-2">
                            <span class="material-symbols-outlined text-blue-600 text-sm mt-0.5">info</span>
                            <div class="text-sm text-blue-900">
                                <p class="font-medium mb-1">Selected File</p>
                                <p class="text-blue-800 font-mono">{{ data.file.name }}</p>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="mb-6">
                    <div class="grid grid-cols-2 gap-4">
                        <!-- Update Existing Client -->
                        <button
                            type="button"
                            (click)="onSelectImportType(true)"
                            class="import-type-card group hover:border-amber-500 hover:bg-amber-50 transition-all"
                        >
                            <div class="flex flex-col items-center text-center p-6">
                                <div class="w-16 h-16 rounded-full bg-amber-100 group-hover:bg-amber-200 flex items-center justify-center mb-4 transition-colors">
                                    <span class="material-symbols-outlined text-3xl text-amber-700">update</span>
                                </div>
                                <h3 class="text-lg font-semibold text-gray-900 mb-2">Update Existing Client</h3>
                                <p class="text-sm text-gray-600">
                                    This document is an updated version of an existing client record
                                </p>
                            </div>
                        </button>

                        <!-- Create New Client -->
                        <button
                            type="button"
                            (click)="onSelectImportType(false)"
                            class="import-type-card group hover:border-lime-500 hover:bg-lime-50 transition-all"
                        >
                            <div class="flex flex-col items-center text-center p-6">
                                <div class="w-16 h-16 rounded-full bg-lime-100 group-hover:bg-lime-200 flex items-center justify-center mb-4 transition-colors">
                                    <span class="material-symbols-outlined text-3xl text-lime-700">add_circle</span>
                                </div>
                                <h3 class="text-lg font-semibold text-gray-900 mb-2">Create New Client</h3>
                                <p class="text-sm text-gray-600">
                                    This is a new client that doesn't exist in the system
                                </p>
                            </div>
                        </button>
                    </div>
                </div>

                <div class="flex justify-end gap-3">
                    <p-button
                        label="Cancel"
                        severity="secondary"
                        variant="outlined"
                        (onClick)="onCancel()"
                    />
                </div>
            </div>

            <!-- Step 2: Select Client (for updates) -->
            <div *ngIf="currentStep === 'select-client'">

                <div *ngIf="loadingClients" class="flex justify-center py-8">
                    <p-progressSpinner styleClass="w-12 h-12" />
                </div>

                <div *ngIf="!loadingClients" class="mb-6">
                    <label class="block text-sm font-medium text-gray-700 mb-2">Select Client</label>
                    <p-dropdown
                        [(ngModel)]="selectedClient"
                        [options]="clients()"
                        optionLabel="displayLabel"
                        placeholder="Select a client..."
                        [filter]="true"
                        filterBy="displayLabel,documentNumber,clientName"
                        [style]="{'width': '100%'}"
                        [showClear]="true"
                        appendTo="body"
                    >
                        <ng-template pTemplate="selectedItem" let-client>
                            <div *ngIf="client" class="flex items-center gap-2">
                                <span class="font-mono text-sm">{{ client.documentNumber }}</span>
                                <span>-</span>
                                <span>{{ client.clientName }}</span>
                                <span class="ml-auto font-mono text-xs bg-gray-100 px-2 py-1 rounded">v{{ client.currentVersion }}</span>
                            </div>
                        </ng-template>
                        <ng-template pTemplate="item" let-client>
                            <div class="flex items-center gap-2">
                                <span class="font-mono text-sm">{{ client.documentNumber }}</span>
                                <span>-</span>
                                <span>{{ client.clientName }}</span>
                                <span class="ml-auto font-mono text-xs bg-gray-100 px-2 py-1 rounded">v{{ client.currentVersion }}</span>
                            </div>
                        </ng-template>
                    </p-dropdown>
                </div>

                <div class="flex justify-end gap-3">
                    <p-button
                        label="Back"
                        severity="secondary"
                        variant="outlined"
                        (onClick)="onBack()"
                    />
                    <p-button
                        label="Next"
                        severity="primary"
                        [disabled]="!selectedClient"
                        (onClick)="onClientSelected()"
                    />
                </div>
            </div>

            <!-- Step 3: Confirm Version Upgrade -->
            <div *ngIf="currentStep === 'confirm-version'">
                <div class="mb-6">
                    <div class="flex items-center gap-3 mb-4">
                        <span class="material-symbols-outlined text-4xl text-lime-500">published_with_changes</span>
                        <div>
                            <h2 class="text-xl font-semibold text-gray-900">Confirm Version Upgrade</h2>
                            <p class="text-sm text-gray-600 mt-1">Choose the version upgrade type</p>
                        </div>
                    </div>

                    <div class="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
                        <div class="flex items-start gap-2">
                            <span class="material-symbols-outlined text-blue-600 text-sm mt-0.5">info</span>
                            <div class="text-sm text-blue-900">
                                <p class="font-medium mb-1">Selected Client</p>
                                <p class="text-blue-800">
                                    <span class="font-mono bg-blue-100 px-2 py-0.5 rounded">{{ selectedClient?.documentNumber }}</span>
                                    - {{ selectedClient?.clientName }}
                                </p>
                                <p class="text-blue-800 mt-2">
                                    Current Version: <span class="font-mono bg-blue-100 px-2 py-0.5 rounded">v{{ selectedClient?.currentVersion }}</span>
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="mb-6">
                    <p class="text-sm font-medium text-gray-700 mb-3">Do you want to upgrade to a major version?</p>
                    
                    <div class="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-4">
                        <div class="flex items-start gap-2">
                            <span class="material-symbols-outlined text-amber-600 text-sm mt-0.5">help</span>
                            <div class="text-sm text-amber-900">
                                <p class="font-medium mb-1">Current version: v{{ selectedClient?.currentVersion }}</p>
                                <p class="text-amber-800">
                                    Do you want to upgrade to <span class="font-mono bg-amber-100 px-2 py-0.5 rounded">v{{ getNextMajorVersion() }}</span>?
                                </p>
                            </div>
                        </div>
                    </div>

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

                    <div class="grid grid-cols-2 gap-4">
                        <!-- Yes - Major Upgrade -->
                        <button
                            type="button"
                            (click)="onVersionUpgradeDecision(true)"
                            class="version-choice-card group hover:border-lime-500 hover:bg-lime-50 transition-all"
                           
                        >
                            <div class="flex flex-col items-center text-center p-6">
                                <div class="w-16 h-16 rounded-full bg-lime-100 group-hover:bg-lime-200 flex items-center justify-center mb-4 transition-colors">
                                    <span class="material-symbols-outlined text-3xl text-lime-700">trending_up</span>
                                </div>
                                <h3 class="text-lg font-semibold text-gray-900 mb-2">Yes</h3>
                                <div class="text-2xl font-bold text-lime-600 mb-2">v{{ getNextMajorVersion() }}</div>
                                <p class="text-sm text-gray-600">
                                    Major version upgrade for significant changes
                                </p>
                            </div>
                        </button>

                        <!-- No - Minor Upgrade -->
                        <button
                            type="button"
                            (click)="onVersionUpgradeDecision(false)"
                            class="version-choice-card group hover:border-blue-500 hover:bg-blue-50 transition-all"
                            
                        >
                            <div class="flex flex-col items-center text-center p-6">
                                <div class="w-16 h-16 rounded-full bg-blue-100 group-hover:bg-blue-200 flex items-center justify-center mb-4 transition-colors">
                                    <span class="material-symbols-outlined text-3xl text-blue-700">edit</span>
                                </div>
                                <h3 class="text-lg font-semibold text-gray-900 mb-2">No</h3>
                                <div class="text-2xl font-bold text-blue-600 mb-2">v{{ getNextMinorVersion() }}</div>
                                <p class="text-sm text-gray-600">
                                    Minor version upgrade for incremental changes
                                </p>
                            </div>
                        </button>
                    </div>
                </div>

                <div class="flex justify-end gap-3">
                    <p-button
                        label="Back"
                        severity="secondary"
                        variant="outlined"
                        (onClick)="onBack()"
                    />
                </div>
            </div>
        </div>
    `,
    styles: [
        `
            .cir-import-type-dialog {
                min-width: 650px;
                max-width: 800px;
            }

            .import-type-card,
            .version-choice-card {
                border: 2px solid #e5e7eb;
                border-radius: 12px;
                background: white;
                cursor: pointer;
                transition: all 0.2s ease;
            }

            .import-type-card:hover,
            .version-choice-card:hover {
                transform: translateY(-2px);
                box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
            }

            .import-type-card:active,
            .version-choice-card:active {
                transform: translateY(0);
            }

            :host ::ng-deep {
                .p-dropdown-panel {
                    max-height: 400px !important;
                }
                
                .p-dropdown-items-wrapper {
                    max-height: 400px !important;
                    overflow-y: auto !important;
                }
                
                .p-dropdown-items {
                    max-height: 400px !important;
                }
            }
        `,
    ],
})
export class CirImportTypeDialogComponent implements OnInit {
    private dialogRef = inject(DynamicDialogRef);
    private config = inject(DynamicDialogConfig);
    private http = inject(HttpClient);

    data: CirImportDialogData = this.config.data;

    currentStep: 'import-type' | 'select-client' | 'confirm-version' = 'import-type';
    isUpdate = false;

    clients = signal<ClientOption[]>([]);
    loadingClients = false;
    selectedClient: ClientOption | null = null;
    versionComment = '';
    showCommentError = signal<boolean>(false);

    ngOnInit(): void {
        // Pre-load clients in the background for faster UX
        this.loadClients();
    }

    async loadClients(): Promise<void> {
        this.loadingClients = true;
        try {
            const response = await this.http.get<any>(`${APP_CONFIG.apiUrl}/client-information-records`).toPromise();
            const records = response?.data || response || [];

            // Transform to client options with display labels
            const clientOptions: ClientOption[] = records.map((record: any) => ({
                id: record.id,
                documentNumber: record.documentNumber,
                clientName: record.clientName,
                currentVersion: record.versionString || `${record.versionMajor}.${record.versionMinor}`,
                versionMajor: record.versionMajor,
                versionMinor: record.versionMinor,
                displayLabel: `${record.documentNumber} - ${record.clientName} (v${record.versionString || record.versionMajor + '.' + record.versionMinor})`,
            }));

            this.clients.set(clientOptions);
        } catch (error) {
            console.error('Failed to load clients:', error);
            this.clients.set([]);
        } finally {
            this.loadingClients = false;
        }
    }

    onSelectImportType(isUpdate: boolean): void {
        this.isUpdate = isUpdate;

        if (isUpdate) {
            // Go to client selection step
            this.currentStep = 'select-client';
        } else {
            // Create new client - close dialog and proceed with default flow
            this.dialogRef.close({
                cancelled: false,
                isUpdate: false,
            });
        }
    }

    onClientSelected(): void {
        if (!this.selectedClient) return;
        this.versionComment = '';
        this.currentStep = 'confirm-version';
    }

    onVersionUpgradeDecision(upgradeMajor: boolean): void {
        if (!this.selectedClient) return;

        if (!this.versionComment?.trim()) {
            this.showCommentError.set(true);
            return;
        }
        this.showCommentError.set(false);

        const targetVersion = upgradeMajor
            ? { major: this.selectedClient.versionMajor + 1, minor: 0 }
            : this.calculateNextMinorVersion();

        this.dialogRef.close({
            cancelled: false,
            isUpdate: true,
            selectedClientId: this.selectedClient.id,
            upgradeMajor,
            targetVersion,
            comment: this.versionComment.trim(),
        });
    }

    onBack(): void {
        if (this.currentStep === 'select-client') {
            this.currentStep = 'import-type';
            this.selectedClient = null;
        } else if (this.currentStep === 'confirm-version') {
            this.currentStep = 'select-client';
        }
    }

    onCancel(): void {
        this.dialogRef.close({ cancelled: true });
    }

    getNextMajorVersion(): string {
        if (!this.selectedClient) return '2.0';
        return `${this.selectedClient.versionMajor + 1}.0`;
    }

    getNextMinorVersion(): string {
        if (!this.selectedClient) return '1.1';
        const nextVersion = this.calculateNextMinorVersion();
        return `${nextVersion.major}.${nextVersion.minor}`;
    }

    private calculateNextMinorVersion(): { major: number; minor: number } {
        if (!this.selectedClient) return { major: 1, minor: 1 };

        let nextMajor = this.selectedClient.versionMajor;
        let nextMinor = this.selectedClient.versionMinor + 1;


        return { major: nextMajor, minor: nextMinor };
    }
}
