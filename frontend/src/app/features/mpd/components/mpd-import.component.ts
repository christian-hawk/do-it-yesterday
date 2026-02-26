import { Component, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { HeaderComponent } from '@/app/shared/components';
import { HttpClient, HttpEventType } from '@angular/common/http';
import { APP_CONFIG } from '@environments/environment';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { DialogService } from 'primeng/dynamicdialog';
import { MpdImportTypeDialogComponent, MpdImportDialogResult } from './mpd-import-type-dialog.component';

@Component({
    selector: 'qc-mpd-import',
    standalone: true,
    imports: [CommonModule, RouterLink, ButtonModule, ToastModule, HeaderComponent],
    providers: [MessageService, DialogService],
    template: `
        <qc-header [title]="'Import Master Product Database'" [fixed]="true">
            <div class="flex gap-4">
                <p-button [routerLink]="['/mpd/products']" variant="outlined" severity="secondary">
                    Back to Products
                </p-button>
            </div>
        </qc-header>

        <div class="p-10 pt-35">
            <div class="bg-white rounded-lg shadow-lg p-8 max-w-4xl mx-auto">
                <div class="mb-8">
                    <h2 class="text-2xl font-semibold mb-3">Import MPD Document</h2>
                    <p class="text-gray-600 mb-2">
                        Upload a Master Product Database PDF or Excel file to automatically extract and create multiple
                        products using AI.
                    </p>
                    <div class="bg-blue-50 border border-blue-200 rounded-lg p-4 mt-4">
                        <div class="flex items-start gap-3">
                            <span class="material-symbols-outlined text-blue-600 mt-0.5">info</span>
                            <div class="text-sm text-blue-800">
                                <p class="font-medium mb-2">What happens after upload?</p>
                                <ul class="list-disc list-inside space-y-1">
                                    <li>The document is processed by our AI to extract product information</li>
                                    <li>All products found in the document will be created automatically</li>
                                    <li>Processing may take a few minutes depending on document size</li>
                                    <li>You'll receive a notification when processing is complete</li>
                                </ul>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="mb-6">
                    <label class="block text-sm font-medium text-gray-700 mb-2">Select File</label>
                    <input
                        #fileInput
                        type="file"
                        accept=".pdf,.xlsx,.xls"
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
                            <p class="text-sm text-gray-500">Supported formats: PDF, Excel (.xlsx, .xls)</p>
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

                <div *ngIf="uploadProgress > 0 && uploadProgress < 100" class="mb-6">
                    <div class="bg-gray-200 rounded-full h-2">
                        <div
                            class="bg-lime-500 h-2 rounded-full transition-all duration-300"
                            [style.width.%]="uploadProgress"
                        ></div>
                    </div>
                    <p class="text-sm text-gray-600 mt-2 text-center">Uploading... {{ uploadProgress }}%</p>
                </div>

                <div class="flex gap-4 justify-center">
                    <button
                        type="button"
                        (click)="openImportDialog()"
                        [disabled]="!selectedFile || isUploading"
                        class="bg-lime-500 hover:bg-lime-600 text-white px-8 py-3 rounded-lg font-medium transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center gap-2"
                    >
                        <span *ngIf="isUploading" class="material-symbols-outlined animate-spin">progress_activity</span>
                        <span *ngIf="isUploading">Uploading...</span>
                        <span *ngIf="!isUploading" class="material-symbols-outlined">cloud_upload</span>
                        <span *ngIf="!isUploading">Import MPD</span>
                    </button>
                    <button
                        type="button"
                        [routerLink]="['/mpd/products']"
                        class="bg-gray-100 hover:bg-gray-200 text-gray-700 px-8 py-3 rounded-lg font-medium transition-colors"
                    >
                        Cancel
                    </button>
                </div>

                <div class="mt-8 pt-6 border-t border-gray-200">
                    <div class="flex items-start gap-3 text-sm text-gray-600">
                        <span class="material-symbols-outlined text-gray-400 mt-0.5">help</span>
                        <div>
                            <p class="font-medium mb-1">Need to create a single product manually?</p>
                            <p>
                                Use the
                                <a [routerLink]="['/mpd/products/new']" class="text-lime-600 hover:underline"
                                    >Create New Product</a
                                >
                                button instead for step-by-step manual entry.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <p-toast position="bottom-right" />
    `,
})
export class MpdImportComponent implements OnDestroy {
    private readonly messageService = inject(MessageService);
    private readonly router = inject(Router);
    private readonly http = inject(HttpClient);
    private readonly dialogService = inject(DialogService);
    private readonly destroy$ = new Subject<void>();

    selectedFile: File | null = null;
    isUploading = false;
    uploadProgress = 0;

    onFileSelected(event: any): void {
        const file = event.target.files[0];
        if (file) {
            const allowedTypes = [
                'application/pdf',
                'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
                'application/vnd.ms-excel', // .xls
            ];

            if (!allowedTypes.includes(file.type)) {
                this.messageService.add({
                    severity: 'error',
                    summary: 'Invalid File Type',
                    detail: 'Please select a PDF or Excel file (.pdf, .xlsx, .xls).',
                    life: 5000,
                });
                return;
            }

            if (file.size > 10 * 1024 * 1024) {
                // 10MB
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
    }

    removeFile(event?: Event): void {
        if (event) {
            event.stopPropagation();
        }
        this.selectedFile = null;
        this.uploadProgress = 0;
        this.isUploading = false;
    }

    formatFileSize(bytes: number): string {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    openImportDialog(): void {
        if (!this.selectedFile) return;

        const ref = this.dialogService.open(MpdImportTypeDialogComponent, {
            header: 'Import Master Product Database',
            width: '700px',
            data: {
                file: this.selectedFile,
            },
        });

        ref.onClose.subscribe((result: MpdImportDialogResult) => {
            if (result && !result.cancelled) {
                this.uploadFile(result);
            }
        });
    }

    uploadFile(importConfig: MpdImportDialogResult): void {
        if (!this.selectedFile) return;

        this.isUploading = true;
        this.uploadProgress = 0;

        try {
            const formData = new FormData();
            formData.append('pdfFile', this.selectedFile);

            // Add import configuration to form data
            if (importConfig.selectedClientId) {
                formData.append('clientRecordId', importConfig.selectedClientId);
            }

            if (importConfig.targetVersion) {
                formData.append('targetVersionMajor', importConfig.targetVersion.major.toString());
                formData.append('targetVersionMinor', importConfig.targetVersion.minor.toString());
            }

            if (importConfig.upgradeMajor !== undefined) {
                formData.append('upgradeMajor', importConfig.upgradeMajor.toString());
            }

            if (importConfig.isUpdate) {
                const comment = importConfig.comment;
                if (comment) {
                    formData.append('comment', comment);
                }
            }

            // Add isCreateNew flag when user selected "Create New"
            if (!importConfig.isUpdate) {
                formData.append('isCreateNew', 'true');
            }

            this.http
                .post(`${APP_CONFIG.apiUrl}/products/upload-pdf`, formData, {
                    reportProgress: true,
                    observe: 'events',
                })
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (event) => {
                        if (event.type === HttpEventType.UploadProgress) {
                            this.uploadProgress = Math.round((100 * event.loaded) / (event.total || 1));
                        } else if (event.type === HttpEventType.Response) {
                            const result = event.body as any;
                            const message = importConfig.isUpdate
                                ? 'MPD document uploaded successfully. Products are being updated with new versions.'
                                : 'MPD document uploaded successfully. Products are being extracted and will appear in the list shortly.';

                            this.messageService.add({
                                severity: 'success',
                                summary: 'Upload Successful',
                                detail: result.message || message,
                                life: 5000,
                            });

                            // Reset form and navigate back to products list after a short delay
                            setTimeout(() => {
                                this.router.navigate(['/mpd/products']);
                            }, 2000);
                        }
                    },
                    error: (error) => {
                        console.error('Upload error:', error);
                        this.messageService.add({
                            severity: 'error',
                            summary: 'Upload Failed',
                            detail: error.error?.message || 'Failed to upload file. Please try again.',
                            life: 5000,
                        });
                        this.isUploading = false;
                        this.uploadProgress = 0;
                    },
                    complete: () => {
                        this.isUploading = false;
                        this.uploadProgress = 100;
                    },
                });
        } catch (error) {
            console.error('Upload error:', error);
            this.messageService.add({
                severity: 'error',
                summary: 'Upload Failed',
                detail: 'Failed to upload file. Please try again.',
                life: 5000,
            });
            this.isUploading = false;
            this.uploadProgress = 0;
        }
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }
}
