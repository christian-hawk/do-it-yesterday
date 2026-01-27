import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog';
import { ButtonModule } from 'primeng/button';
import { DropdownModule } from 'primeng/dropdown';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { APP_CONFIG } from '@environments/environment';
import { ProgressSpinnerModule } from 'primeng/progressspinner';

export interface MpdImportDialogData {
    file: File;
}

export interface MpdImportDialogResult {
    cancelled: boolean;
    isUpdate?: boolean;
    selectedClientId?: string;
    selectedProductIds?: string[];
    upgradeMajor?: boolean;
    targetVersion?: { major: number; minor: number };
    comment?: string;
}

interface ClientOption {
    id: string;
    documentNumber: string;
    clientName: string;
}

interface ProductOption {
    id: string;
    productName: string;
    clientProductNumber: string;
    currentVersion: string;
    versionMajor: number;
    versionMinor: number;
    displayLabel?: string;
}

@Component({
    selector: 'qc-mpd-import-type-dialog',
    standalone: true,
    imports: [CommonModule, ButtonModule, DropdownModule, FormsModule, ProgressSpinnerModule],
    template: `
        <div class="mpd-import-type-dialog">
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
                            (click)="onImportTypeSelected('update')"
                            class="import-type-card p-6 text-left hover:border-amber-400"
                        >
                            <div class="flex items-start gap-3">
                                <span class="material-symbols-outlined text-3xl text-amber-500">update</span>
                                <div>
                                    <h3 class="font-semibold text-gray-900 mb-1">Update Existing MPD</h3>
                                    <p class="text-sm text-gray-600">Update existing products for a client</p>
                                </div>
                            </div>
                        </button>

                        <!-- Create New Client -->
                        <button
                            type="button"
                            (click)="onImportTypeSelected('new')"
                            class="import-type-card p-6 text-left hover:border-lime-400"
                        >
                            <div class="flex items-start gap-3">
                                <span class="material-symbols-outlined text-3xl text-lime-500">add_circle</span>
                                <div>
                                    <h3 class="font-semibold text-gray-900 mb-1">Create New MPD</h3>
                                    <p class="text-sm text-gray-600">Create a new MPD for a client</p>
                                </div>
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
                            </div>
                        </ng-template>
                        <ng-template pTemplate="item" let-client>
                            <div class="flex items-center gap-2">
                                <span class="font-mono text-sm">{{ client.documentNumber }}</span>
                                <span>-</span>
                                <span>{{ client.clientName }}</span>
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

            <!-- Step 3: Select Products (for updates) -->
            <div *ngIf="currentStep === 'select-products'">
                <div class="mb-6">
                    <div class="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
                        <div class="flex items-start gap-2">
                            <span class="material-symbols-outlined text-blue-600 text-sm mt-0.5">info</span>
                            <div class="text-sm text-blue-900">
                                <p class="font-medium mb-1">Selected Client</p>
                                <p class="text-blue-800">
                                    <span class="font-mono bg-blue-100 px-2 py-0.5 rounded">{{ selectedClient?.documentNumber }}</span>
                                    - {{ selectedClient?.clientName }}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                <div *ngIf="loadingProducts" class="flex justify-center py-8">
                    <p-progressSpinner styleClass="w-12 h-12" />
                </div>

                <div *ngIf="!loadingProducts" class="mb-6">
                    <label class="block text-sm font-medium text-gray-700 mb-2">Products for this Client</label>
                    <div class="bg-gray-50 border border-gray-200 rounded-lg p-4 max-h-64 overflow-y-auto">
                        <div *ngIf="products().length === 0" class="text-center py-8 text-gray-500">
                            <p class="text-sm">No products found for this client</p>
                        </div>
                        <div *ngFor="let product of products()" class="flex items-center gap-3 py-3 border-b border-gray-200 last:border-b-0">
                            <div class="flex-1">
                                <p class="font-mono text-sm text-gray-700">{{ product.clientProductNumber }}</p>
                                <p class="text-sm text-gray-600">{{ product.productName }}</p>
                            </div>
                            <span class="font-mono text-xs bg-gray-200 px-2 py-1 rounded">v{{ product.currentVersion }}</span>
                        </div>
                    </div>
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
                        [disabled]="products().length === 0"
                        (onClick)="onProductsSelected()"
                    />
                </div>
            </div>

            <!-- Step 4: Confirm Version Upgrade -->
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
                                <p class="font-medium mb-1">Current Product Version</p>
                                <p class="text-blue-800 mt-2">
                                    Current Version: <span class="font-mono bg-blue-100 px-2 py-0.5 rounded">v{{ currentProductVersion }}</span>
                                </p>
                            </div>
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

                <div class="mb-6">
                    <p class="text-sm font-medium text-gray-700 mb-3">Select upgrade type:</p>
                    <div class="grid grid-cols-2 gap-4">
                        <!-- Major Upgrade -->
                        <button
                            type="button"
                            (click)="onVersionUpgradeSelected(true)"
                            class="version-choice-card group hover:border-lime-500 hover:bg-lime-50 transition-all"
                            [class.border-lime-500]="upgradeMajor === true"
                            
                        >
                            <div class="flex flex-col items-center text-center p-6">
                                <div class="w-16 h-16 rounded-full bg-lime-100 group-hover:bg-lime-200 flex items-center justify-center mb-4 transition-colors">
                                    <span class="material-symbols-outlined text-3xl text-lime-700">trending_up</span>
                                </div>
                                <h3 class="text-lg font-semibold text-gray-900 mb-2">Yes</h3>
                                <div class="text-2xl font-bold text-lime-600 mb-2">{{ nextMajorVersion }}</div>
                                <p class="text-sm text-gray-600">
                                    Major version upgrade for significant changes
                                </p>
                            </div>
                        </button>

                        <!-- Minor Upgrade -->
                        <button
                            type="button"
                            (click)="onVersionUpgradeSelected(false)"
                            class="version-choice-card group hover:border-blue-500 hover:bg-blue-50 transition-all"
                            [class.border-blue-500]="upgradeMajor === false"
                            
                        >
                            <div class="flex flex-col items-center text-center p-6">
                                <div class="w-16 h-16 rounded-full bg-blue-100 group-hover:bg-blue-200 flex items-center justify-center mb-4 transition-colors">
                                    <span class="material-symbols-outlined text-3xl text-blue-700">edit</span>
                                </div>
                                <h3 class="text-lg font-semibold text-gray-900 mb-2">No</h3>
                                <div class="text-2xl font-bold text-blue-600 mb-2">{{ nextMinorVersion }}</div>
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
            .mpd-import-type-dialog {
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
                padding: 1.5rem;
                text-align: left;
            }

            .import-type-card:hover,
            .version-choice-card:hover {
                transform: translateY(-2px);
                box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
                border-color: #d1d5db;
            }

            .import-type-card:active,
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
export class MpdImportTypeDialogComponent implements OnInit {
    private readonly dialogRef = inject(DynamicDialogRef);
    private readonly config = inject(DynamicDialogConfig);
    private readonly http = inject(HttpClient);

    data: MpdImportDialogData = this.config.data;

    currentStep: 'import-type' | 'select-client' | 'select-products' | 'confirm-version' = 'import-type';
    loadingClients = false;
    loadingProducts = false;

    clients = signal<ClientOption[]>([]);
    products = signal<ProductOption[]>([]);

    selectedClient: ClientOption | null = null;
    upgradeMajor: boolean | null = null;
    importType: 'update' | 'new' | null = null;
    versionComment = '';
    showCommentError = signal<boolean>(false);

    currentProductVersion = '';
    nextMajorVersion = '';
    nextMinorVersion = '';

    ngOnInit(): void {
        // Pre-load clients in background for better UX
        this.loadClients();
    }

    loadClients(): void {
        this.loadingClients = true;
        // Fetch all clients with a large limit to get all records
        this.http
            .get<any>(`${APP_CONFIG.apiUrl}/client-information-records`)
            .subscribe({
                next: (response) => {
                    // Handle paginated response
                    const data = response.data || response;
                    const clientOptions = data.map((client: any) => ({
                        id: client.id,
                        documentNumber: client.documentNumber || 'N/A',
                        clientName: client.clientName || 'Unknown',
                        displayLabel: `${client.documentNumber || 'N/A'} - ${client.clientName || 'Unknown'}`,
                    }));
                    this.clients.set(clientOptions);
                    this.loadingClients = false;
                },
                error: (error) => {
                    console.error('Failed to load clients:', error);
                    this.loadingClients = false;
                },
            });
    }

    loadProducts(): void {
        if (!this.selectedClient) return;

        this.loadingProducts = true;
        this.http
            .get<any>(`${APP_CONFIG.apiUrl}/client-information-records/${this.selectedClient.id}/products`)
            .subscribe({
                next: (response) => {
                    const data = response.data || response;
                    const productOptions = data?.map((product: any) => ({
                        id: product.id,
                        productName: product.productName || 'Unknown',
                        clientProductNumber: product.clientProductNumber || 'N/A',
                        currentVersion: `${product.versionMajor}.${product.versionMinor}`,
                        versionMajor: product.versionMajor,
                        versionMinor: product.versionMinor,
                    }));
                    this.products.set(productOptions);


                    // Set current version from maximum version across all products
                    if (productOptions.length > 0) {
                        // Find product with max version
                        const maxVersionProduct = productOptions.reduce((prev: ProductOption, current: ProductOption) => {
                            if (current.versionMajor > prev.versionMajor) {
                                return current;
                            } else if (current.versionMajor === prev.versionMajor) {
                                return current.versionMinor > prev.versionMinor ? current : prev;
                            }
                            return prev;
                        }, productOptions[0]);

                        this.currentProductVersion = maxVersionProduct.currentVersion;
                        this.calculateNextVersions(maxVersionProduct.versionMajor, maxVersionProduct.versionMinor);
                    }

                    this.loadingProducts = false;
                },
                error: (error) => {
                    console.error('Failed to load products:', error);
                    this.loadingProducts = false;
                },
            });
    }

    calculateNextVersions(major: number, minor: number): void {
        // Major upgrade
        this.nextMajorVersion = `v${major + 1}.0`;

        // Minor upgrade with 10-limit rule
        let nextMinor = minor + 1;
        let nextMajor = major;
        this.nextMinorVersion = `v${nextMajor}.${nextMinor}`;
    }

    onImportTypeSelected(type: 'update' | 'new'): void {
        // Store the import type for later use
        this.importType = type;
        // Both update and new require client selection first
        this.currentStep = 'select-client';
        // Load clients if not already loaded
        if (this.clients().length === 0 && !this.loadingClients) {
            this.loadClients();
        }
    }

    onClientSelected(): void {
        if (!this.selectedClient) return;

        // For "new" import type, proceed directly with the selected client
        if (this.importType === 'new') {
            this.dialogRef.close({
                cancelled: false,
                isUpdate: false,
                selectedClientId: this.selectedClient.id,
            } as MpdImportDialogResult);
            return;
        }

        // For "update" import type, load and display products
        this.currentStep = 'select-products';
        this.loadProducts();
    }

    onProductsSelected(): void {
        this.versionComment = '';
        this.currentStep = 'confirm-version';
    }

    onVersionUpgradeSelected(isMajor: boolean): void {
        if (!this.versionComment?.trim()) {
            this.showCommentError.set(true);
            return;
        }
        this.showCommentError.set(false);

        this.upgradeMajor = isMajor;
        if (!this.selectedClient) return;

        const targetVersion = this.upgradeMajor
            ? {
                major: parseInt(this.nextMajorVersion.split('.')[0].substring(1), 10),
                minor: 0,
            }
            : {
                major: parseInt(this.nextMinorVersion.split('.')[0].substring(1), 10),
                minor: parseInt(this.nextMinorVersion.split('.')[1], 10),
            };
        this.dialogRef.close({
            cancelled: false,
            isUpdate: true,
            selectedClientId: this.selectedClient.id,
            selectedProductIds: this.products().map((p) => p.id),
            upgradeMajor: this.upgradeMajor,
            targetVersion,
            comment: this.versionComment.trim(),
        } as MpdImportDialogResult);
    }


    onBack(): void {
        if (this.currentStep === 'select-client') {
            this.currentStep = 'import-type';
            this.selectedClient = null;
        } else if (this.currentStep === 'select-products') {
            this.currentStep = 'select-client';
        } else if (this.currentStep === 'confirm-version') {
            this.currentStep = 'select-products';
        }
    }

    onCancel(): void {
        this.dialogRef.close({
            cancelled: true,
        } as MpdImportDialogResult);
    }
}
