import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DialogRef } from '@angular/cdk/dialog';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpEventType } from '@angular/common/http';
import { APP_CONFIG } from '@environments/environment';
import { ButtonModule } from 'primeng/button';
import { DropdownModule } from 'primeng/dropdown';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ClientRecordsService } from '@/app/core/services/client-records.service';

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

@Component({
    selector: 'qc-import-approved-carriers-dialog',
    standalone: true,
    imports: [CommonModule, FormsModule, ButtonModule, DropdownModule, ToastModule],
    providers: [MessageService],
    template: `
        <div class="bg-white rounded-lg shadow-lg" style="min-width: 720px; max-width: 900px;">
            <div class="flex justify-between items-center p-6 border-b border-gray-200">
                <h2 class="text-xl font-semibold">Import Carriers</h2>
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
                            accept=".pdf,.doc,.docx"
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
                                <p class="text-gray-600 mb-1">Click to choose a file or drag and drop</p>
                                <p class="text-sm text-gray-500">Supported formats: PDF, Word (.docx, .doc)</p>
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

                <div *ngIf="step() === 2" class="space-y-6">
                    <div class="bg-blue-50 border border-blue-200 rounded-lg p-4">
                        <div class="flex items-start gap-2">
                            <span class="material-symbols-outlined text-blue-600 text-sm mt-0.5">info</span>
                            <div class="text-sm text-blue-900">
                                <p class="font-medium mb-1">Confirm version upgrade</p>
                                <p class="text-blue-800">
                                    This import will update approved carrier for products under the selected client.
                                </p>
                            </div>
                        </div>
                    </div>

                    <div class="border border-gray-200 rounded-lg overflow-hidden">
                        <div class="bg-gray-50 px-4 py-3 text-sm font-medium text-gray-700 flex items-center justify-between">
                            <span>Products ({{ productsForUpgrade().length }})</span>
                            <span *ngIf="loadingProducts()" class="text-gray-500"><i class="pi pi-spin pi-spinner"></i></span>
                        </div>
                        <div class="max-h-56 overflow-auto">
                            <div *ngIf="!loadingProducts() && productsForUpgrade().length === 0" class="p-4 text-sm text-gray-500">
                                No products found for this client.
                            </div>
                            <div
                                *ngFor="let p of productsForUpgrade()"
                                class="flex items-center justify-between px-4 py-3 border-t border-gray-100"
                            >
                                <div class="font-medium text-gray-900">{{ p.productName }}</div>
                                <div class="font-mono text-sm text-gray-600">{{ formatVersion(p.versionMajor, p.versionMinor) }}</div>
                            </div>
                        </div>
                    </div>

                     <div>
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

                    <div>
                        <p class="text-sm font-medium text-gray-700 mb-3">Select upgrade type:</p>
                        <div class="grid grid-cols-2 gap-4">
                            <button
                                type="button"
                                (click)="selectUpgrade(true)"
                                class="border-2 rounded-lg bg-white hover:border-lime-500 hover:bg-lime-50 transition-all"
                                [ngClass]="{
                                    'border-lime-500': upgradeMajor() === true,
                                    'border-gray-200': upgradeMajor() !== true
                                }"
                            >
                                <div class="p-6 text-center">
                                    <div class="text-lg font-semibold text-gray-900 mb-1">Major Update</div>
                                    <div class="text-sm text-gray-600">Increment major version (for extracted products).</div>
                                </div>
                            </button>

                            <button
                                type="button"
                                (click)="selectUpgrade(false)"
                                class="border-2 rounded-lg bg-white hover:border-blue-500 hover:bg-blue-50 transition-all"
                                [ngClass]="{
                                    'border-blue-500': upgradeMajor() === false,
                                    'border-gray-200': upgradeMajor() !== false
                                }"
                            >
                                <div class="p-6 text-center">
                                    <div class="text-lg font-semibold text-gray-900 mb-1">Minor Update</div>
                                    <div class="text-sm text-gray-600">Increment minor version</div>
                                </div>
                            </button>
                        </div>
                    </div>
                </div>

                <div *ngIf="uploadProgress() > 0 && uploadProgress() < 100" class="mb-2">
                    <div class="bg-gray-200 rounded-full h-2">
                        <div
                            class="bg-lime-500 h-2 rounded-full transition-all duration-300"
                            [style.width.%]="uploadProgress()"
                        ></div>
                    </div>
                    <p class="text-sm text-gray-600 mt-2 text-center">Uploading... {{ uploadProgress() }}%</p>
                </div>

                <div class="flex justify-end gap-2">
                    <p-button
                        *ngIf="step() === 2"
                        label="Back"
                        variant="outlined"
                        severity="secondary"
                        [disabled]="isUploading()"
                        (onClick)="goBack()"
                    />

                    <p-button label="Cancel" variant="outlined" severity="secondary" (onClick)="onCancel()" />

                    <p-button
                        *ngIf="step() === 1"
                        label="Next"
                        icon="pi pi-arrow-right"
                        severity="success"
                        [disabled]="!selectedClientId || !selectedFile || loadingProducts()"
                        [loading]="loadingProducts()"
                        (onClick)="goToVersionStep()"
                    />

                    <p-button
                        *ngIf="step() === 2"
                        label="Upload and Process"
                        icon="pi pi-cloud-upload"
                        severity="success"
                        [disabled]="productsForUpgrade().length === 0 || upgradeMajor() === null || !versionComment?.trim() || isUploading()"
                        [loading]="isUploading()"
                        (onClick)="uploadFile()"
                    />
                </div>

                <p-toast position="bottom-right" />
            </div>
        </div>
    `,
})
export class ImportApprovedCarriersDialogComponent implements OnInit {
    private dialogRef = inject(DialogRef);
    private clientRecordsService = inject(ClientRecordsService);
    private http = inject(HttpClient);
    private messageService = inject(MessageService);

    clientOptions = signal<ClientOption[]>([]);
    selectedClientId: string | null = null;

    step = signal<1 | 2>(1);
    productsForUpgrade = signal<ProductForUpgrade[]>([]);
    loadingProducts = signal(false);
    upgradeMajor = signal<boolean | null>(null);
    versionComment = '';
    showCommentError = signal<boolean>(false);

    selectedFile: File | null = null;
    isUploading = signal(false);
    uploadProgress = signal(0);


    ngOnInit(): void {
        this.loadClients();
    }

    private loadClients(): void {
        this.clientRecordsService.getClientRecords(1, 100).subscribe({
            next: (resp) => {
                const options: ClientOption[] = (resp.data || []).map((r: any) => ({
                    label: `${r.clientName} (${r.documentNumber})`,
                    value: r.id,
                }));
                this.clientOptions.set(options);
            },
            error: () => {
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to load clients',
                    life: 5000,
                });
            },
        });
    }

    goToVersionStep(): void {
        if (!this.selectedClientId || !this.selectedFile) {
            return;
        }

        this.loadingProducts.set(true);
        this.productsForUpgrade.set([]);
        this.upgradeMajor.set(null);
        this.versionComment = '';
        this.showCommentError.set(false);

        this.clientRecordsService.getProductsForClient(this.selectedClientId).subscribe({
            next: (products: any[]) => {
                const mapped: ProductForUpgrade[] = (products || []).map((p: any) => ({
                    id: p.id,
                    productName: p.productName,
                    versionMajor: p.versionMajor ?? 1,
                    versionMinor: p.versionMinor ?? 0,
                }));
                this.productsForUpgrade.set(mapped);
                this.step.set(2);
                this.loadingProducts.set(false);
            },
            error: () => {
                this.loadingProducts.set(false);
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to load products for selected client',
                    life: 5000,
                });
            },
        });
    }

    goBack(): void {
        this.step.set(1);
        this.productsForUpgrade.set([]);
        this.upgradeMajor.set(null);
    }

    selectUpgrade(isMajor: boolean): void {
        this.upgradeMajor.set(isMajor);
    }

    formatVersion(major: number, minor: number): string {
        return `v${major}.${minor}`;
    }

    onFileSelected(event: any): void {
        const file = event.target.files[0];
        if (!file) {
            return;
        }

        const allowedTypes = [
            'application/pdf',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/msword',
        ];

        if (!allowedTypes.includes(file.type)) {
            this.messageService.add({
                severity: 'error',
                summary: 'Invalid File Type',
                detail: 'Please select a PDF or Word file (.pdf, .docx, .doc).',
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

    uploadFile(): void {
        if (!this.selectedFile || !this.selectedClientId) {
            return;
        }

        if (this.upgradeMajor() === null) {
            this.messageService.add({
                severity: 'warn',
                summary: 'Select Version Upgrade',
                detail: 'Please select major or minor version upgrade before uploading.',
                life: 5000,
            });
            return;
        }

        if (!this.versionComment?.trim()) {
            this.showCommentError.set(true);
            return;
        }
        this.showCommentError.set(false);

        this.isUploading.set(true);
        this.uploadProgress.set(0);

        const formData = new FormData();
        formData.append('file', this.selectedFile);
        formData.append('clientRecordId', this.selectedClientId);
        formData.append('upgradeMajor', String(this.upgradeMajor() === true));
        formData.append('comment', this.versionComment.trim());

        this.http
            .post(`${APP_CONFIG.apiUrl}/products/approved-carriers/upload`, formData, {
                reportProgress: true,
                observe: 'events',
                withCredentials: true,
            })
            .subscribe({
                next: (event) => {
                    if (event.type === HttpEventType.UploadProgress) {
                        this.uploadProgress.set(Math.round((100 * event.loaded) / (event.total || 1)));
                    } else if (event.type === HttpEventType.Response) {
                        const result = event.body as any;
                        this.messageService.add({
                            severity: 'success',
                            summary: 'Upload Successful',
                            detail: result?.message || 'Carrier document uploaded successfully. Processing has started.',
                            life: 5000,
                        });

                        setTimeout(() => {
                            this.dialogRef.close(true);
                        }, 500);
                    }
                },
                error: (error) => {
                    this.messageService.add({
                        severity: 'error',
                        summary: 'Upload Failed',
                        detail: error?.error?.message || 'Failed to upload file. Please try again.',
                        life: 5000,
                    });
                    this.isUploading.set(false);
                    this.uploadProgress.set(0);
                },
                complete: () => {
                    this.isUploading.set(false);
                    this.uploadProgress.set(100);
                },
            });
    }

    onCancel(): void {
        this.dialogRef.close(false);
    }
}
