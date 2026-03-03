import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DialogRef, DIALOG_DATA } from '@angular/cdk/dialog';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpEventType } from '@angular/common/http';
import { APP_CONFIG } from '@environments/environment';
import { ButtonModule } from 'primeng/button';
import { DropdownModule } from 'primeng/dropdown';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ClientRecordsService } from '@/app/core/services/client-records.service';
import {
    ProductVersionUpgradeDialogData,
    ProductVersionUpgradeDialogResult
} from '../../../features/mpd/components/product-version-upgrade-dialog.component';
import { ProductVersionUpgradePanelComponent } from '../../../features/mpd/components/product-version-upgrade-panel.component';

interface ClientOption {
    label: string;
    value: string;
}

interface ProductForUpgrade {
    id: string;
    productName: string;
    versionMajor: number;
    versionMinor: number;
}

interface ImportSampleRequestSummaryDialogData {
    // No data needed - client selection in dialog
}

@Component({
    selector: 'qc-import-sample-request-summary-dialog',
    standalone: true,
    imports: [CommonModule, FormsModule, ButtonModule, DropdownModule, ToastModule, ProductVersionUpgradePanelComponent],
    providers: [MessageService],
    template: `
        <div class="bg-white rounded-lg shadow-lg relative" style="min-width: 720px; max-width: 900px; z-index: 1050;">
            <div class="flex justify-between items-center p-6 border-b border-gray-200">
                <h2 class="text-xl font-semibold">Import Sample Requirement Summary</h2>
                <button type="button" class="p-2 hover:bg-gray-100 rounded-lg" (click)="onCancel()">
                    <i class="pi pi-times text-gray-400"></i>
                </button>
            </div>

            <div class="p-6 space-y-6">
                <div *ngIf="step() === 1" class="space-y-6">
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-2">Select Client</label>
                        <p-dropdown
                            [options]="clientOptions()"
                            [(ngModel)]="selectedClientId"
                            optionLabel="label"
                            optionValue="value"
                            placeholder="Select client"
                            [filter]="true"
                            filterBy="label"
                            appendTo="body"
                            class="w-full"
                        />
                    </div>

                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-2">Select File</label>
                        <input
                            #fileInput
                            type="file"
                            accept=".pdf"
                            (change)="onFileSelected($event)"
                            style="display: none"
                        />

                        <div
                            class="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-lime-400 transition-colors cursor-pointer"
                            (click)="fileInput.click()"
                            [class.border-lime-400]="selectedFile"
                        >
                            <div *ngIf="!selectedFile">
                                <span class="material-symbols-outlined text-4xl text-gray-400 mb-2">upload_file</span>
                                <p class="text-gray-600 mb-1">Click to choose a PDF</p>
                                <p class="text-sm text-gray-500">Supported format: PDF</p>
                                <p class="text-sm text-gray-500 mt-1">Maximum file size: 10MB</p>
                            </div>

                            <div *ngIf="selectedFile" class="flex items-center justify-center gap-3">
                                <span class="material-symbols-outlined text-4xl text-lime-600">description</span>
                                <div class="text-left">
                                    <p class="text-sm font-medium text-gray-800">{{ selectedFile.name }}</p>
                                    <p class="text-xs text-gray-600">{{ formatFileSize(selectedFile.size) }}</p>
                                </div>
                                <button
                                    type="button"
                                    (click)="removeFile($event)"
                                    class="ml-4 text-red-500 hover:text-red-700"
                                >
                                    <span class="material-symbols-outlined">close</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                <div *ngIf="isUploading() || (uploadProgress() > 0 && uploadProgress() < 100)" class="mb-2">
                    <div class="bg-gray-200 rounded-full h-2">
                        <div
                            class="bg-lime-500 h-2 rounded-full transition-all duration-300"
                            [style.width.%]="uploadProgress()"
                        ></div>
                    </div>
                    <p class="text-sm text-gray-600 mt-2 text-center">Uploading... {{ uploadProgress() }}%</p>
                </div>

                <div *ngIf="step() === 1" class="flex justify-end gap-3 mt-6">
                    <p-button label="Cancel" severity="secondary" (onClick)="onCancel()" />
                    <p-button
                        label="Continue"
                        icon="pi pi-arrow-right"
                        (onClick)="onContinue()"
                        [disabled]="!canProceed"
                        [loading]="isLoadingProducts()"
                    />
                </div>

                <div *ngIf="step() === 2" class="space-y-6">
                    <div class="bg-blue-50 border border-blue-200 rounded-lg p-4">
                        <div class="flex items-start gap-2">
                            <span class="material-symbols-outlined text-blue-600 text-sm mt-0.5">info</span>
                            <div class="text-sm text-blue-900">
                                <p class="font-semibold text-blue-800 mb-1">
                                    {{ productsForUpgrade().length }} product(s) will be updated
                                </p>
                                <p class="text-blue-700">
                                    The system will extract sample requirements and update all products for this client.
                                </p>
                            </div>
                        </div>
                    </div>

                    <div class="border rounded-lg p-4 max-h-60 overflow-y-auto">
                        <h3 class="text-sm font-semibold text-gray-700 mb-3">Products to Update:</h3>
                        <ul class="space-y-2">
                            <li *ngFor="let product of productsForUpgrade()" class="flex items-center gap-2 text-sm text-gray-600">
                                <span class="material-symbols-outlined text-lime-600 text-base">check_circle</span>
                                <span>{{ product.productName }}</span>
                                <span class="text-xs text-gray-400">(v{{ product.versionMajor }}.{{ product.versionMinor }})</span>
                            </li>
                        </ul>
                    </div>

                    <div class="flex justify-between gap-3 mt-6">
                        <p-button label="Back" severity="secondary" icon="pi pi-arrow-left" (onClick)="onBack()" />
                        <p-button
                            label="Upload & Process"
                            icon="pi pi-upload"
                            (onClick)="onGoToVersionUpgrade()"
                            [disabled]="productsForUpgrade().length === 0"
                        />
                    </div>
                </div>

                <div *ngIf="step() === 3" class="space-y-6">
                    <qc-product-version-upgrade-panel
                        *ngIf="versionUpgradeData()"
                        [data]="versionUpgradeData()!"
                        [disabled]="isUploading()"
                        (confirm)="onVersionUpgradeConfirmed($event)"
                        (cancel)="onVersionUpgradeCancelled()"
                    />
                </div>

                <p-toast position="bottom-right" />
            </div>
        </div>
    `,
})
export class ImportSampleRequestSummaryDialogComponent implements OnInit {
    private readonly dialogRef = inject(DialogRef<boolean>);
    private readonly http = inject(HttpClient);
    private readonly config = APP_CONFIG;
    private readonly messageService = inject(MessageService);
    private readonly clientRecordsService = inject(ClientRecordsService);
    readonly data = inject<ImportSampleRequestSummaryDialogData>(DIALOG_DATA);

    selectedFile: File | null = null;
    selectedClientId: string | null = null;
    clientOptions = signal<ClientOption[]>([]);
    productsForUpgrade = signal<ProductForUpgrade[]>([]);
    step = signal<1 | 2 | 3>(1);
    versionUpgradeData = signal<ProductVersionUpgradeDialogData | null>(null);
    isUploading = signal(false);
    uploadProgress = signal(0);
    isLoadingProducts = signal(false);

    ngOnInit(): void {
        this.loadClients();
    }

    private loadClients(): void {
        this.clientRecordsService.getAllClientRecords().subscribe({
            next: (clients) => {
                const options = clients.map((c) => ({
                    label: c.clientName || 'Unnamed Client',
                    value: c.id,
                }));
                this.clientOptions.set(options);
            },
            error: (_error: any) => {
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to load clients',
                    life: 5000,
                });
            },
        });
    }

    onFileSelected(event: any): void {
        const file = event.target.files[0];
        if (!file) {
            return;
        }

        const allowedTypes = ['application/pdf'];

        if (!allowedTypes.includes(file.type)) {
            this.messageService.add({
                severity: 'error',
                summary: 'Invalid File Type',
                detail: 'Please select a PDF file (.pdf).',
                life: 5000,
            });
            return;
        }

        if (file.size > 10 * 1024 * 1024) {
            this.messageService.add({
                severity: 'error',
                summary: 'File Too Large',
                detail: 'File size must be less than 10MB.',
                life: 5000,
            });
            return;
        }

        this.selectedFile = file;
    }

    removeFile(event?: Event): void {
        if (event) {
            event.stopPropagation();
        }
        this.selectedFile = null;
        this.uploadProgress.set(0);
        this.isUploading.set(false);
    }

    formatFileSize(bytes: number): string {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    onContinue(): void {
        if (!this.selectedFile || !this.selectedClientId) {
            this.messageService.add({
                severity: 'warn',
                summary: 'Missing Information',
                detail: 'Please select both a client and a file',
                life: 3000,
            });
            return;
        }

        this.isLoadingProducts.set(true);
        this.clientRecordsService.getProductsForClient(this.selectedClientId).subscribe({
            next: (products: any[]) => {
                const productsList = (products || []).map((p: any) => ({
                    id: p.id,
                    productName: p.productName,
                    versionMajor: p.versionMajor ?? 1,
                    versionMinor: p.versionMinor ?? 0,
                }));
                this.productsForUpgrade.set(productsList);

                const firstProduct = productsList?.[0];
                this.versionUpgradeData.set(
                    firstProduct
                        ? ({
                            productName: `${productsList.length} product(s)`,
                            currentVersion: `${firstProduct.versionMajor}.${firstProduct.versionMinor}`,
                            versionMajor: firstProduct.versionMajor,
                            versionMinor: firstProduct.versionMinor,
                        } as ProductVersionUpgradeDialogData)
                        : null,
                );

                this.isLoadingProducts.set(false);
                this.step.set(2);
            },
            error: () => {
                this.isLoadingProducts.set(false);
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to load products for this client',
                    life: 5000,
                });
            },
        });
    }

    onBack(): void {
        this.step.set(1);
    }

    onGoToVersionUpgrade(): void {
        if (!this.selectedFile || this.productsForUpgrade().length === 0 || !this.versionUpgradeData()) {
            return;
        }
        this.step.set(3);
    }

    onVersionUpgradeCancelled(): void {
        this.step.set(2);
    }

    onVersionUpgradeConfirmed(result: ProductVersionUpgradeDialogResult): void {
        if (!result || result.cancelled) {
            return;
        }

        // Immediate UI feedback (disable panel + show progress) before HTTP progress events arrive
        this.isUploading.set(true);
        this.uploadProgress.set(0);

        const firstProduct = this.productsForUpgrade()[0];
        if (!firstProduct) {
            this.isUploading.set(false);
            return;
        }

        const versionConfig = {
            targetVersionMajor: result.targetVersion?.major ?? firstProduct.versionMajor,
            targetVersionMinor: result.targetVersion?.minor ?? firstProduct.versionMinor,
            upgradeMajor: result.upgradeMajor ?? false,
            comment: result.comment,
        };

        this.uploadFile(versionConfig);
    }

    uploadFile(versionConfig: any): void {
        if (!this.selectedFile || !this.selectedClientId) {
            return;
        }

        this.isUploading.set(true);
        this.uploadProgress.set(0);

        const formData = new FormData();
        formData.append('file', this.selectedFile);
        formData.append('clientRecordId', this.selectedClientId);
        formData.append('targetVersionMajor', versionConfig.targetVersionMajor.toString());
        formData.append('targetVersionMinor', versionConfig.targetVersionMinor.toString());
        formData.append('upgradeMajor', versionConfig.upgradeMajor.toString());
        if (versionConfig.comment) {
            formData.append('comment', versionConfig.comment);
        }

        this.http
            .post<any>(`${this.config.apiUrl}/products/sample-request-summary/upload`, formData, {
                withCredentials: true,
                reportProgress: true,
                observe: 'events',
            })
            .subscribe({
                next: (event) => {
                    if (event.type === HttpEventType.UploadProgress && event.total) {
                        const progress = Math.round((event.loaded / event.total) * 100);
                        this.uploadProgress.set(progress);
                    } else if (event.type === HttpEventType.Response) {
                        this.messageService.add({
                            severity: 'success',
                            summary: 'Success',
                            detail: 'Sample request summary uploaded successfully and sent to ML pipeline',
                            life: 5000,
                        });
                        setTimeout(() => {
                            this.dialogRef.close(true);
                        }, 500);
                    }
                },
                error: (error) => {
                    this.isUploading.set(false);
                    this.uploadProgress.set(0);
                    this.messageService.add({
                        severity: 'error',
                        summary: 'Upload Failed',
                        detail: error?.error?.message || 'Failed to upload document',
                        life: 5000,
                    });
                },
                complete: () => {
                    this.isUploading.set(false);
                    this.uploadProgress.set(100);
                },
            });
    }

    get canProceed(): boolean {
        return !!this.selectedFile && !!this.selectedClientId;
    }

    onCancel(): void {
        this.dialogRef.close(false);
    }
}
